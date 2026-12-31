<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';
import { isTauriApp, openExternalUrl } from '@/utils/tauri';

import type {
  ArtistInsight,
  FormattedArtistConcert
} from '@/features/player/types/artistInsights.types';
import type { AlbumDetail, SearchResult } from '@/features/search/types/search.types';

interface Props {
  artists: ArtistInsight[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  navigate: [];
  back: [];
}>();

const PORTRAIT_SIZE = 720;
const MAX_ALBUMS = 3;
const COUNTRY_CODE = /^[A-Z]{2}$/;

const player = usePlayer();
const playerStore = usePlayerStore();
const { locale, t } = useI18n({ useScope: 'global' });
const { customFetch } = useApi();
const toast = useToast();

const activeArtistIndex = ref(0);
const pendingAlbumId = ref<string | null>(null);
const isShowingOriginal = ref(false);

const activeArtist = computed(() => props.artists[activeArtistIndex.value] ?? props.artists[0]);
const track = computed(() => player.currentTrack.value);

const biography = computed<string | undefined>(() => {
  const artist = activeArtist.value;
  return isShowingOriginal.value && artist?.originalDescription
    ? artist.originalDescription
    : artist?.description;
});

const facts = computed<string>(() => {
  const artist = activeArtist.value;
  if (!artist) return '';
  const life = [formatOrigin(artist.origin), formatActiveYears(artist.activeYears)]
    .filter(Boolean)
    .join(', ');
  return [life, artist.genres.join(', ')]
    .filter(Boolean)
    .map((sentence) => `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`)
    .join(' ');
});

const concerts = computed<FormattedArtistConcert[]>(() =>
  (activeArtist.value?.concerts ?? []).flatMap((concert) => {
    const date = new Date(concert.datetime);
    if (Number.isNaN(date.getTime())) return [];
    const hasTime = concert.datetime.includes('T');
    return [
      {
        id: concert.id,
        day: String(date.getDate()),
        month: new Intl.DateTimeFormat(locale.value, { month: 'short' }).format(date),
        venue: concert.venueName || concert.title,
        place: [
          concert.city || concert.country,
          hasTime && date.toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' })
        ]
          .filter(Boolean)
          .join(', '),
        url: concert.offersUrl || concert.url
      }
    ];
  })
);

const concertSearchUrl = computed(
  () => `https://www.bandsintown.com/${encodeURIComponent(activeArtist.value?.name ?? '')}`
);

function formatOrigin(origin?: string): string {
  if (!origin || !COUNTRY_CODE.test(origin)) return origin ?? '';
  return new Intl.DisplayNames(locale.value, { type: 'region' }).of(origin) ?? origin;
}

function formatActiveYears(years?: string): string {
  if (!years) return '';
  return years.endsWith('–')
    ? t('player.artistInsights.activeSince', { year: years.slice(0, -1) })
    : t('player.artistInsights.activeBetween', { years });
}

function formatDuration(seconds?: number): string {
  if (!seconds) return '';
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

function isTrackActive(song: SearchResult): boolean {
  return playerStore.currentTrack?.videoId === song.id;
}

function playTopTrack(songs: SearchResult[], index: number): void {
  const clicked = songs[index];
  if (clicked && isTrackActive(clicked) && !playerStore.error && !playerStore.isLoading) {
    player.togglePlay();
    return;
  }
  const queue = songs.map((song) => ({
    videoId: song.id,
    title: song.title,
    artist: song.artist,
    artists: song.artists,
    artistId: song.artistId,
    thumbnailUrl: song.thumbnailUrl,
    durationSeconds: song.durationSeconds || 0
  }));
  playerStore.playbackContext = null;
  player.playQueue(queue, index, true);
}

function getSongIcon(song: SearchResult): string {
  return isTrackActive(song) && player.isPlaying.value ? 'ph:pause-fill' : 'ph:play-fill';
}

function isAlbumActive(album: SearchResult): boolean {
  const context = playerStore.playbackContext;
  return context?.type === 'album' && context.sourceId === album.id;
}

function isAlbumPlaying(album: SearchResult): boolean {
  return isAlbumActive(album) && player.isPlaying.value;
}

async function playAlbum(album: SearchResult): Promise<void> {
  if (isAlbumActive(album) && !playerStore.error) {
    player.togglePlay();
    return;
  }
  if (pendingAlbumId.value) return;
  pendingAlbumId.value = album.id;
  try {
    const detail = await customFetch<AlbumDetail>('/api/album', { query: { id: album.id } });
    if (detail.tracks.length === 0) throw new Error('Empty album');
    playerStore.playbackContext = {
      type: 'album',
      sourceId: album.id,
      currentOffset: detail.tracks.length,
      totalItems: detail.tracks.length
    };
    player.playQueue(
      detail.tracks.map((song) => ({
        videoId: song.id,
        title: song.title,
        artist: song.artist || detail.artist,
        artists: song.artists,
        artistId: song.artistId,
        thumbnailUrl: song.thumbnailUrl || detail.thumbnailUrl,
        durationSeconds: song.durationSeconds || 0
      })),
      0,
      true
    );
  } catch {
    toast.danger(t('player.errors.playback'));
  } finally {
    pendingAlbumId.value = null;
  }
}

async function openExternal(url: string): Promise<void> {
  if (isTauriApp()) {
    await openExternalUrl(url).catch(() => {});
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

watch(
  () => props.artists.map((artist) => artist.name).join('|'),
  () => {
    activeArtistIndex.value = 0;
  }
);

watch(activeArtist, (artist, previous) => {
  if (artist?.name !== previous?.name) isShowingOriginal.value = false;
});
</script>

<template>
  <section class="artist-insights" :aria-label="$t('player.artistInsights.sectionTitle')">
    <div v-if="track" class="artist-insights__now" data-morph-target="bar">
      <span
        class="artist-insights__now-surface"
        data-morph-target="surface"
        aria-hidden="true"></span>
      <span class="artist-insights__now-cover" data-morph-target="cover">
        <AppCoverImage :src="resizeImageUrl(track.thumbnailUrl, IMAGE_SIZE.thumb)">
          <AppIcon name="ph:music-note-fill" />
        </AppCoverImage>
      </span>
      <div class="artist-insights__now-info" data-morph-target="info">
        <span class="artist-insights__song-title" data-morph-target="title">{{ track.title }}</span>
        <AppTrackArtists
          :track="track"
          class="artist-insights__muted"
          data-morph-target="artist"
          @click.capture="emit('navigate')" />
      </div>
      <button
        type="button"
        class="artist-insights__play"
        data-morph-target="play"
        :aria-label="player.isPlaying.value ? $t('player.pause') : $t('player.play')"
        @click="player.togglePlay()">
        <AppSpinner v-if="player.isLoading.value" size="sm" />
        <AppIcon v-else :name="player.isPlaying.value ? 'ph:pause-fill' : 'ph:play-fill'" />
      </button>
      <button
        type="button"
        class="artist-insights__icon-button"
        data-morph-target="back"
        :aria-label="$t('player.artistInsights.backToPlayer')"
        @click="emit('back')">
        <AppIcon name="ph:caret-up-bold" />
      </button>
    </div>

    <div v-if="activeArtist" class="artist-insights__inner">
      <div
        v-if="artists.length > 1"
        class="artist-insights__artists"
        role="group"
        :aria-label="$t('player.artistInsights.artistsLabel')">
        <button
          v-for="(artist, index) in artists"
          :key="artist.name"
          type="button"
          class="artist-insights__artist"
          :aria-pressed="index === activeArtistIndex"
          @click="activeArtistIndex = index">
          <span class="artist-insights__artist-image">
            <AppCoverImage :src="artist.thumbnailUrl || undefined" :is-pending="artist.isLoading">
              {{ artist.name.charAt(0) }}
            </AppCoverImage>
          </span>
          {{ artist.name }}
        </button>
      </div>

      <div class="artist-insights__top" :aria-busy="activeArtist.isLoading">
        <div class="artist-insights__portrait">
          <AppCoverImage
            :key="activeArtist.name"
            :src="resizeImageUrl(activeArtist.thumbnailUrl || undefined, PORTRAIT_SIZE)"
            :is-pending="activeArtist.isLoading">
            {{ activeArtist.name.charAt(0) }}
          </AppCoverImage>
        </div>

        <section class="artist-insights__about">
          <h2 class="artist-insights__name">{{ activeArtist.name }}</h2>
          <template v-if="activeArtist.isLoading">
            <AppSkeleton width="60%" height="20px" />
            <AppSkeleton width="100%" height="110px" />
            <AppSkeleton width="180px" height="46px" border-radius="var(--radius-control)" />
          </template>
          <template v-else>
            <p v-if="facts" class="artist-insights__facts">{{ facts }}</p>
            <p class="artist-insights__biography">
              {{ biography || $t('player.artistInsights.noBio') }}
            </p>
            <button
              v-if="activeArtist.isTranslated && activeArtist.originalDescription"
              type="button"
              class="artist-insights__text-button"
              @click="isShowingOriginal = !isShowingOriginal">
              {{
                isShowingOriginal
                  ? $t('player.artistInsights.showTranslatedBio')
                  : $t('player.artistInsights.showOriginalBio')
              }}
            </button>
            <div class="artist-insights__actions">
              <NuxtLink
                v-if="activeArtist.id"
                :to="`/artist/${encodeURIComponent(activeArtist.id)}`"
                class="artist-insights__button artist-insights__button--primary"
                @click="emit('navigate')">
                {{ $t('player.artistInsights.openArtistPage') }}
              </NuxtLink>
              <button
                v-for="link in activeArtist.externalLinks"
                :key="link.url"
                type="button"
                class="artist-insights__button"
                @click="openExternal(link.url)">
                {{ link.label }}
                <AppIcon name="ph:arrow-square-out" />
              </button>
            </div>
          </template>
        </section>

        <section class="artist-insights__concerts">
          <h3 class="artist-insights__heading">{{ $t('player.artistInsights.concerts') }}</h3>
          <template v-if="activeArtist.isLoading">
            <AppSkeleton v-for="item in 3" :key="item" width="100%" height="52px" />
          </template>
          <ul v-else-if="concerts.length > 0" class="artist-insights__list">
            <li v-for="concert in concerts" :key="concert.id" class="artist-insights__concert">
              <span class="artist-insights__date">
                <span class="artist-insights__day">{{ concert.day }}</span>
                <span class="artist-insights__muted">{{ concert.month }}</span>
              </span>
              <span class="artist-insights__concert-info">
                <span class="artist-insights__song-title">{{ concert.venue }}</span>
                <span class="artist-insights__muted">{{ concert.place }}</span>
              </span>
              <button
                type="button"
                class="artist-insights__icon-button"
                :aria-label="$t('player.artistInsights.tickets', { venue: concert.venue })"
                @click="openExternal(concert.url)">
                <AppIcon name="ph:arrow-square-out" />
              </button>
            </li>
          </ul>
          <template v-else>
            <p class="artist-insights__empty">{{ $t('player.artistInsights.noConcerts') }}</p>
            <button
              type="button"
              class="artist-insights__button"
              @click="openExternal(concertSearchUrl)">
              {{ $t('player.artistInsights.searchConcerts') }}
              <AppIcon name="ph:arrow-square-out" />
            </button>
          </template>
        </section>
      </div>

      <div
        v-if="
          activeArtist.isLoading ||
          activeArtist.topSongs.length > 0 ||
          activeArtist.albums.length > 0
        "
        class="artist-insights__bottom">
        <section v-if="activeArtist.isLoading || activeArtist.topSongs.length > 0">
          <h3 class="artist-insights__heading">{{ $t('player.artistInsights.topTracks') }}</h3>
          <template v-if="activeArtist.isLoading">
            <AppSkeleton
              v-for="item in 5"
              :key="item"
              class="artist-insights__song-skeleton"
              width="100%"
              height="44px" />
          </template>
          <ol v-else class="artist-insights__list">
            <li v-for="(song, index) in activeArtist.topSongs" :key="song.id">
              <button
                type="button"
                class="artist-insights__song"
                :class="{ 'artist-insights__song--active': isTrackActive(song) }"
                :aria-current="isTrackActive(song) || undefined"
                @click="playTopTrack(activeArtist.topSongs, index)">
                <span class="artist-insights__song-rank">
                  <AppIcon
                    :name="getSongIcon(song)"
                    class="artist-insights__song-icon"
                    aria-hidden="true" />
                  <span class="artist-insights__song-index">
                    <AppPlayingIndicator v-if="isTrackActive(song)" />
                    <template v-else>{{ index + 1 }}</template>
                  </span>
                </span>
                <span class="artist-insights__song-cover">
                  <AppCoverImage :src="resizeImageUrl(song.thumbnailUrl, IMAGE_SIZE.thumb)">
                    <AppIcon name="ph:music-note-fill" />
                  </AppCoverImage>
                </span>
                <span class="artist-insights__song-title">{{ song.title }}</span>
                <span class="artist-insights__muted">
                  {{ formatDuration(song.durationSeconds) }}
                </span>
              </button>
            </li>
          </ol>
        </section>

        <section v-if="activeArtist.isLoading || activeArtist.albums.length > 0">
          <h3 class="artist-insights__heading">{{ $t('player.artistInsights.albums') }}</h3>
          <div class="artist-insights__albums">
            <template v-if="activeArtist.isLoading">
              <AppSkeleton
                v-for="item in MAX_ALBUMS"
                :key="item"
                class="artist-insights__album-cover"
                width="100%"
                height="auto" />
            </template>
            <div
              v-for="album in activeArtist.albums.slice(0, MAX_ALBUMS)"
              v-else
              :key="album.id"
              class="artist-insights__album">
              <NuxtLink
                :to="`/album/${encodeURIComponent(album.id)}`"
                class="artist-insights__album-link"
                @click="emit('navigate')">
                <span class="artist-insights__album-cover">
                  <AppCoverImage :src="resizeImageUrl(album.thumbnailUrl, IMAGE_SIZE.card)">
                    <AppIcon name="ph:vinyl-record" />
                  </AppCoverImage>
                </span>
                <span class="artist-insights__album-title">{{ album.title }}</span>
              </NuxtLink>
              <span class="artist-insights__album-overlay">
                <button
                  type="button"
                  class="artist-insights__play artist-insights__album-play"
                  :class="{
                    'artist-insights__album-play--visible':
                      isAlbumActive(album) || pendingAlbumId === album.id
                  }"
                  :aria-label="`${isAlbumPlaying(album) ? $t('player.pause') : $t('player.play')}: ${album.title}`"
                  :aria-busy="pendingAlbumId === album.id"
                  @click="playAlbum(album)">
                  <AppSpinner v-if="pendingAlbumId === album.id" size="sm" />
                  <AppIcon
                    v-else
                    :name="isAlbumPlaying(album) ? 'ph:pause-fill' : 'ph:play-fill'" />
                </button>
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.artist-insights {
  position: relative;
  z-index: 11;
  min-height: 100%;
  background: var(--color-bg);
  color: var(--color-text-primary);

  &__now {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: calc(14px + var(--safe-area-top, 0px) + var(--titlebar-height, 0px)) 40px 14px;
    font-size: var(--text-sm);
  }

  &__now-surface {
    position: absolute;
    inset: 0;
    z-index: -1;
    border: 1px solid transparent;
    border-bottom-color: var(--color-border);
    background: var(--color-bg);
    pointer-events: none;
  }

  &__now-cover {
    flex: none;
    width: 40px;
    height: 40px;
    border-radius: var(--radius-sm);
  }

  &__now-info,
  &__concert-info {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  &__play,
  &__icon-button {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-control);
    background: none;
    color: inherit;
    font-size: 18px;
    cursor: pointer;
  }

  &__play {
    border-radius: var(--radius-play);
    background: var(--color-primary);
    color: var(--color-primary-foreground);
  }

  &__icon-button:hover {
    background: var(--color-surface-raised);
  }

  &__inner {
    box-sizing: border-box;
    max-width: 1360px;
    margin: 0 auto;
    padding: 40px 40px calc(56px + var(--safe-area-bottom, 0px));
  }

  &__artists {
    display: flex;
    gap: 6px;
    margin: 0 0 28px -6px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  &__artist {
    display: flex;
    flex: none;
    align-items: center;
    gap: 10px;
    height: 48px;
    padding: 0 18px 0 6px;
    border: 0;
    border-radius: 999px;
    background: none;
    color: var(--color-text-secondary);
    font: inherit;
    font-weight: var(--font-weight-medium);
    cursor: pointer;

    &:hover {
      color: var(--color-text-primary);
    }

    &[aria-pressed='true'] {
      background: var(--color-surface-raised);
      color: var(--color-text-primary);
    }
  }

  &__artist-image {
    flex: none;
    width: 36px;
    height: 36px;
    border-radius: 50%;
  }

  &__top {
    display: grid;
    grid-template-columns: minmax(0, 380px) minmax(0, 1fr) minmax(0, 320px);
    gap: 48px;
    align-items: start;
  }

  &__portrait {
    aspect-ratio: 1;
    border-radius: max(var(--radius-md), 8px);
    font-size: 120px;
  }

  &__about {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
    min-width: 0;
  }

  &__name {
    margin: 0;
    font-family: var(--font-heading);
    font-size: var(--text-display);
    font-weight: var(--font-weight-heading);
    letter-spacing: var(--heading-spacing);
    line-height: 1.02;
    overflow-wrap: anywhere;
  }

  &__facts,
  &__biography,
  &__empty {
    margin: 0;
  }

  &__facts,
  &__empty,
  &__muted {
    color: var(--color-text-secondary);
  }

  &__biography {
    max-width: 58ch;
    max-height: 13.5em;
    overflow-y: auto;
    font-size: 17px;
    line-height: 1.6;
    white-space: pre-line;
    scrollbar-width: thin;
  }

  &__text-button {
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--color-text-secondary);
    font: inherit;
    font-weight: var(--font-weight-medium);
    cursor: pointer;

    &:hover {
      color: var(--color-text-primary);
    }
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  &__button {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    height: 46px;
    padding: 0 20px;
    border: 0;
    border-radius: var(--radius-control);
    background: var(--color-surface-raised);
    color: var(--color-text-primary);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    text-decoration: none;
    cursor: pointer;

    &--primary {
      background: var(--color-primary);
      color: var(--color-primary-foreground);
    }
  }

  &__concerts {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
    min-width: 0;
  }

  &__heading {
    margin: 0 0 16px;
    font-family: var(--font-heading);
    font-size: var(--text-section);
    font-weight: var(--font-weight-heading);
  }

  &__concerts &__heading {
    margin-bottom: 0;
  }

  &__list {
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__concert {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 10px 0;

    & + & {
      border-top: 1px solid var(--color-border);
    }
  }

  &__date {
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: center;
    width: 54px;
    line-height: 1.1;
  }

  &__day {
    font-size: 24px;
    font-weight: var(--font-weight-heading);
    font-variant-numeric: tabular-nums;
  }

  &__muted {
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }

  &__bottom {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
    gap: 28px 48px;
    margin-top: 48px;
  }

  &__song {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 7px 0;
    border: 0;
    border-radius: var(--radius-sm);
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover, var(--color-surface-raised));
    }

    &--active {
      color: var(--color-primary);
    }
  }

  &__song-rank {
    display: grid;
    flex: none;
    place-items: center start;
    width: 20px;
    color: var(--color-text-secondary);
    font-variant-numeric: tabular-nums;
  }

  &__song-icon {
    display: none;
    color: var(--color-text-primary);
    font-size: 16px;
  }

  @media (hover: hover) {
    &__song:hover &__song-icon {
      display: block;
    }

    &__song:hover &__song-index {
      display: none;
    }
  }

  &__song:focus-visible &__song-icon {
    display: block;
  }

  &__song:focus-visible &__song-index {
    display: none;
  }

  &__song-cover {
    flex: none;
    width: 44px;
    height: 44px;
    border-radius: var(--radius-sm);
  }

  &__song-title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-weight: var(--font-weight-medium);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__now-info &__song-title,
  &__concert-info &__song-title,
  &__now-info &__muted {
    flex: none;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__song-skeleton {
    margin-bottom: 14px;
  }

  &__albums {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--card-gap);
  }

  &__album {
    position: relative;
    min-width: 0;

    &:hover .artist-insights__album-title {
      text-decoration: underline;
    }
  }

  &__album-link {
    display: block;
    color: inherit;
    text-decoration: none;
  }

  &__album-overlay {
    position: absolute;
    inset: 0 0 auto;
    display: grid;
    place-items: end;
    aspect-ratio: 1;
    padding: 10px;
    pointer-events: none;
  }

  &__album-play {
    box-shadow: var(--shadow-lg);
    opacity: 0;
    transform: translateY(6px);
    transition:
      opacity var(--transition-fast),
      transform var(--transition-fast);
    pointer-events: auto;

    &--visible,
    &:focus-visible {
      opacity: 1;
      transform: none;
    }

    @media (hover: none) {
      opacity: 1;
      transform: none;
    }

    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  }

  &__album:hover &__album-play {
    opacity: 1;
    transform: none;
  }

  &__album-cover {
    display: block;
    aspect-ratio: 1;
    border-radius: var(--radius-md);
    font-size: 32px;
  }

  &__album-title {
    display: block;
    margin-top: 12px;
    overflow: hidden;
    font-weight: var(--font-weight-medium);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  button:focus-visible,
  a:focus-visible {
    outline: 2px solid var(--color-text-primary);
    outline-offset: 2px;
  }

  @media (max-width: 1150px) {
    &__top {
      grid-template-columns: minmax(0, 300px) minmax(0, 1fr);
      gap: 36px;
    }

    &__concerts {
      grid-column: 1 / -1;
    }
  }

  @media (max-width: 700px) {
    &__now {
      padding: calc(10px + var(--safe-area-top, 0px)) 20px 10px;
    }

    &__inner {
      padding: 24px 20px calc(40px + var(--safe-area-bottom, 0px));
    }

    &__top {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 28px;
    }

    &__biography {
      max-height: none;
    }
  }
}
</style>
