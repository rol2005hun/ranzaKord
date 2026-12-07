<script setup lang="ts">
import { openUrl } from '@tauri-apps/plugin-opener';

import { isTauriApp } from '@/utils/tauri';

import type {
  ArtistInsight,
  FormattedArtistConcert,
  FormattedConcertDate
} from '@/features/player/types/artistInsights.types';
import type { SearchResult } from '@/features/search/types/search.types';

interface Props {
  artists: ArtistInsight[];
  loading: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'navigate'): void;
}>();

const player = usePlayer();
const playerStore = usePlayerStore();
const { locale, t } = useI18n();
const rootRef = ref<HTMLElement | null>(null);
const activeArtistIndex = ref(0);
const showOriginalBio = ref<Record<string, boolean>>({});
let observer: IntersectionObserver | null = null;

function isShowingOriginal(artist: ArtistInsight): boolean {
  return Boolean(showOriginalBio.value[`${artist.id}-${artist.name}`]);
}

function toggleOriginalBio(artist: ArtistInsight): void {
  const key = `${artist.id}-${artist.name}`;
  showOriginalBio.value[key] = !showOriginalBio.value[key];
}

const activeArtist = computed(() => props.artists[activeArtistIndex.value] ?? props.artists[0]);

function prevArtist(): void {
  if (props.artists.length <= 1) return;
  activeArtistIndex.value =
    (activeArtistIndex.value - 1 + props.artists.length) % props.artists.length;
}

function nextArtist(): void {
  if (props.artists.length <= 1) return;
  activeArtistIndex.value = (activeArtistIndex.value + 1) % props.artists.length;
}

function selectArtist(index: number): void {
  if (index >= 0 && index < props.artists.length) {
    activeArtistIndex.value = index;
  }
}

function formatPlays(plays?: string): string {
  if (!plays) return '';
  if (/\bplays?\b/i.test(plays)) {
    return `${plays.replace(/\s*\bplays?\b/i, '').trim()} ${t('player.artistInsights.playsUnit')}`;
  }
  return plays;
}

function formatConcertDate(iso: string): FormattedConcertDate {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return { month: '', day: '', time: '' };
  }
  const loc = locale.value === 'hu' ? 'hu-HU' : 'en-US';
  return {
    month: date.toLocaleDateString(loc, { month: 'short' }).toUpperCase(),
    day: date.toLocaleDateString(loc, { day: '2-digit' }),
    time: date.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })
  };
}

const formattedConcerts = computed<FormattedArtistConcert[]>(() => {
  const concerts = activeArtist.value?.concerts || [];
  return concerts.map((concert) => ({
    ...concert,
    formattedDate: formatConcertDate(concert.datetime),
    locationLabel: [concert.city, concert.country].filter(Boolean).join(', ')
  }));
});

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
  player.playQueue(queue, index, true);
}

async function openExternal(url: string): Promise<void> {
  if (isTauriApp()) {
    await openUrl(url).catch(() => {});
    return;
  }
  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

function setupObserver(): void {
  observer?.disconnect();
  if (typeof IntersectionObserver === 'undefined' || !rootRef.value) return;

  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          observer?.unobserve(entry.target);
        }
      }
    },
    {
      threshold: 0.08,
      rootMargin: '0px 0px -40px 0px'
    }
  );

  const targets = rootRef.value.querySelectorAll('[data-reveal]');
  for (const el of targets) {
    observer.observe(el);
  }
}

watch(
  () => props.artists,
  () => {
    activeArtistIndex.value = 0;
  }
);

watch(
  () => [props.artists, props.loading, activeArtistIndex.value],
  () => {
    nextTick(() => {
      setupObserver();
    });
  }
);

onMounted(() => {
  nextTick(() => {
    setupObserver();
  });
});

onUnmounted(() => {
  observer?.disconnect();
  observer = null;
});
</script>

<template>
  <section ref="rootRef" class="artist-insights">
    <div class="artist-insights__inner">
      <div class="artist-insights__top-row" data-reveal>
        <h2 class="artist-insights__heading">
          {{ $t('player.artistInsights.sectionTitle') }}
        </h2>

        <div v-if="artists.length > 1" class="artist-insights__switcher">
          <div class="artist-insights__dots">
            <button
              v-for="(item, idx) in artists"
              :key="`dot-${item.id}-${item.name}`"
              type="button"
              class="artist-insights__dot"
              :class="{ 'artist-insights__dot--active': idx === activeArtistIndex }"
              :aria-label="item.name"
              :data-tooltip="item.name"
              data-tooltip-position="top"
              @click="selectArtist(idx)">
              <img
                v-if="item.thumbnailUrl"
                :src="item.thumbnailUrl"
                alt=""
                referrerpolicy="no-referrer" />
              <span v-else>{{ idx + 1 }}</span>
            </button>
          </div>

          <span class="artist-insights__counter">
            {{ activeArtistIndex + 1 }} / {{ artists.length }}
          </span>

          <div class="artist-insights__arrows">
            <button
              type="button"
              class="artist-insights__arrow-btn"
              :aria-label="$t('player.artistInsights.previousArtist')"
              :data-tooltip="$t('player.artistInsights.previousArtist')"
              data-tooltip-position="top"
              @click="prevArtist">
              <AppIcon name="ph:caret-left-bold" />
            </button>
            <button
              type="button"
              class="artist-insights__arrow-btn"
              :aria-label="$t('player.artistInsights.nextArtist')"
              :data-tooltip="$t('player.artistInsights.nextArtist')"
              data-tooltip-position="top"
              @click="nextArtist">
              <AppIcon name="ph:caret-right-bold" />
            </button>
          </div>
        </div>
      </div>

      <div
        v-if="(loading && artists.length === 0) || activeArtist?.isLoading"
        class="artist-insight-card artist-insight-card--skeleton is-revealed">
        <div class="artist-insight-card__header">
          <div class="artist-insight-card__header-content">
            <div class="artist-insight-card__identity">
              <AppSkeleton width="84px" height="84px" circle />
              <div class="artist-insight-card__meta">
                <h3 v-if="activeArtist?.name" class="artist-insight-card__name">
                  {{ activeArtist.name }}
                </h3>
                <AppSkeleton v-else width="200px" height="28px" />
                <div class="artist-insight-card__facts">
                  <AppSkeleton width="120px" height="16px" />
                  <AppSkeleton width="90px" height="16px" />
                </div>
                <div class="artist-insight-card__genres">
                  <AppSkeleton width="64px" height="22px" border-radius="9999px" />
                  <AppSkeleton width="76px" height="22px" border-radius="9999px" />
                  <AppSkeleton width="58px" height="22px" border-radius="9999px" />
                </div>
              </div>
            </div>
            <AppSkeleton width="150px" height="38px" border-radius="9999px" />
          </div>
        </div>

        <div class="artist-insight-card__grid">
          <div class="artist-insight-card__panel is-revealed">
            <AppSkeleton width="180px" height="20px" />
            <AppSkeleton width="100%" height="14px" />
            <AppSkeleton width="94%" height="14px" />
            <AppSkeleton width="82%" height="14px" />
            <AppSkeleton width="60%" height="14px" />
          </div>
          <div class="artist-insight-card__panel is-revealed">
            <AppSkeleton width="160px" height="20px" />
            <AppSkeleton width="100%" height="56px" border-radius="0.75rem" />
            <AppSkeleton width="100%" height="56px" border-radius="0.75rem" />
          </div>
        </div>

        <div class="artist-insight-card__section is-revealed">
          <AppSkeleton width="150px" height="20px" />
          <div class="artist-insight-card__tracks">
            <AppSkeleton
              v-for="n in 5"
              :key="`sk-track-${n}`"
              width="100%"
              height="56px"
              border-radius="0.75rem" />
          </div>
        </div>

        <div class="artist-insight-card__section is-revealed">
          <AppSkeleton width="180px" height="20px" />
          <div class="artist-insight-card__albums">
            <div v-for="n in 6" :key="`sk-album-${n}`" class="artist-insight-card__album">
              <div class="artist-insight-card__album-cover">
                <AppSkeleton width="100%" height="100%" border-radius="0.55rem" />
              </div>
              <AppSkeleton width="80%" height="14px" />
            </div>
          </div>
        </div>
      </div>

      <Transition v-else-if="activeArtist" name="artist-switch" mode="out-in">
        <article
          :key="`${activeArtist.id}-${activeArtist.name}`"
          class="artist-insight-card is-revealed"
          data-reveal>
          <div class="artist-insight-card__header">
            <img
              v-if="activeArtist.bannerUrl || activeArtist.thumbnailUrl"
              :src="activeArtist.bannerUrl || activeArtist.thumbnailUrl"
              alt=""
              aria-hidden="true"
              class="artist-insight-card__banner" />
            <div class="artist-insight-card__header-content">
              <div class="artist-insight-card__identity">
                <div class="artist-insight-card__avatar">
                  <img
                    v-if="activeArtist.thumbnailUrl"
                    :src="activeArtist.thumbnailUrl"
                    alt=""
                    referrerpolicy="no-referrer" />
                  <AppIcon v-else name="ph:microphone-stage-fill" />
                </div>
                <div class="artist-insight-card__meta">
                  <h3 class="artist-insight-card__name">{{ activeArtist.name }}</h3>
                  <div class="artist-insight-card__facts">
                    <span v-if="activeArtist.origin" class="artist-insight-card__fact">
                      <AppIcon name="ph:map-pin-fill" />
                      {{ $t('player.artistInsights.origin') }}: {{ activeArtist.origin }}
                    </span>
                    <span v-if="activeArtist.activeYears" class="artist-insight-card__fact">
                      <AppIcon name="ph:calendar-blank-fill" />
                      {{ $t('player.artistInsights.activeYears') }}: {{ activeArtist.activeYears }}
                    </span>
                  </div>
                  <div v-if="activeArtist.genres.length > 0" class="artist-insight-card__genres">
                    <span
                      v-for="genre in activeArtist.genres"
                      :key="genre"
                      class="artist-insight-card__genre">
                      {{ genre }}
                    </span>
                  </div>
                </div>
              </div>

              <NuxtLink
                v-if="activeArtist.id"
                :to="`/artist/${encodeURIComponent(activeArtist.id)}`"
                class="artist-insight-card__profile-btn"
                @click="emit('navigate')">
                <span>{{ $t('player.artistInsights.openArtistPage') }}</span>
                <AppIcon name="ph:arrow-up-right-bold" />
              </NuxtLink>
            </div>
          </div>

          <div class="artist-insight-card__grid">
            <div
              class="artist-insight-card__panel is-revealed"
              data-reveal
              style="--reveal-delay: 80ms">
              <h4 class="artist-insight-card__panel-title">
                <AppIcon name="ph:info-fill" />
                <span>{{ $t('player.artistInsights.about') }}</span>
              </h4>
              <p v-if="activeArtist.description" class="artist-insight-card__bio">
                {{
                  isShowingOriginal(activeArtist) && activeArtist.originalDescription
                    ? activeArtist.originalDescription
                    : activeArtist.description
                }}
              </p>
              <p v-else class="artist-insight-card__empty">
                {{ $t('player.artistInsights.noBio') }}
              </p>

              <div
                v-if="activeArtist.isTranslated && activeArtist.originalDescription"
                class="artist-insight-card__translation-bar">
                <span class="artist-insight-card__translation-badge">
                  <AppIcon name="ph:translate" />
                  {{ $t('player.artistInsights.autoTranslated') }}
                </span>
                <button
                  type="button"
                  class="artist-insight-card__translation-toggle"
                  @click="toggleOriginalBio(activeArtist)">
                  {{
                    isShowingOriginal(activeArtist)
                      ? $t('player.artistInsights.showTranslatedBio')
                      : $t('player.artistInsights.showOriginalBio')
                  }}
                </button>
              </div>

              <div v-if="activeArtist.externalLinks.length > 0" class="artist-insight-card__links">
                <button
                  v-for="link in activeArtist.externalLinks"
                  :key="link.url"
                  type="button"
                  class="artist-insight-card__link-chip"
                  @click="openExternal(link.url)">
                  <span>{{ link.label }}</span>
                  <AppIcon name="ph:arrow-square-out" />
                </button>
              </div>
            </div>

            <div
              class="artist-insight-card__panel is-revealed"
              data-reveal
              style="--reveal-delay: 160ms">
              <h4 class="artist-insight-card__panel-title">
                <AppIcon name="ph:ticket-fill" />
                <span>{{ $t('player.artistInsights.concerts') }}</span>
              </h4>

              <div v-if="formattedConcerts.length > 0" class="artist-insight-card__concerts">
                <div
                  v-for="concert in formattedConcerts"
                  :key="concert.id"
                  class="artist-insight-card__concert">
                  <div class="artist-insight-card__concert-date">
                    <span class="artist-insight-card__concert-month">
                      {{ concert.formattedDate.month }}
                    </span>
                    <span class="artist-insight-card__concert-day">
                      {{ concert.formattedDate.day }}
                    </span>
                  </div>
                  <div class="artist-insight-card__concert-info">
                    <div class="artist-insight-card__concert-venue">
                      {{ concert.venueName || concert.title }}
                    </div>
                    <div class="artist-insight-card__concert-location">
                      {{ concert.locationLabel }}
                      <span v-if="concert.formattedDate.time">
                        · {{ concert.formattedDate.time }}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    class="artist-insight-card__concert-btn"
                    :aria-label="$t('player.artistInsights.tickets')"
                    :data-tooltip="$t('player.artistInsights.tickets')"
                    data-tooltip-position="top"
                    @click="openExternal(concert.offersUrl || concert.url)">
                    <AppIcon name="ph:arrow-up-right-bold" />
                  </button>
                </div>
              </div>
              <div v-else class="artist-insight-card__concerts-empty">
                <p class="artist-insight-card__empty">
                  {{ $t('player.artistInsights.noConcerts') }}
                </p>
                <div class="artist-insight-card__links">
                  <button
                    type="button"
                    class="artist-insight-card__link-chip"
                    @click="
                      openExternal(
                        `https://www.bandsintown.com/${encodeURIComponent(activeArtist.name)}`
                      )
                    ">
                    <span>{{ $t('player.artistInsights.searchConcerts') }}</span>
                    <AppIcon name="ph:arrow-square-out" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div
            v-if="activeArtist.topSongs.length > 0"
            class="artist-insight-card__section is-revealed"
            data-reveal
            style="--reveal-delay: 200ms">
            <h4 class="artist-insight-card__panel-title">
              <AppIcon name="ph:fire-fill" />
              <span>{{ $t('player.artistInsights.topTracks') }}</span>
            </h4>
            <div class="artist-insight-card__tracks">
              <button
                v-for="(song, idx) in activeArtist.topSongs"
                :key="song.id"
                type="button"
                class="artist-insight-card__track"
                :class="{ 'artist-insight-card__track--active': isTrackActive(song) }"
                @click.stop="playTopTrack(activeArtist.topSongs, idx)">
                <span class="artist-insight-card__track-index">
                  <AppPlayingIndicator v-if="isTrackActive(song)" />
                  <template v-else>{{ idx + 1 }}</template>
                </span>
                <img
                  v-if="song.thumbnailUrl"
                  :src="song.thumbnailUrl"
                  alt=""
                  class="artist-insight-card__track-thumb"
                  referrerpolicy="no-referrer" />
                <div class="artist-insight-card__track-meta">
                  <span class="artist-insight-card__track-title">{{ song.title }}</span>
                  <span v-if="song.plays" class="artist-insight-card__track-plays">
                    {{ formatPlays(song.plays) }}
                  </span>
                </div>
                <AppIcon
                  :name="
                    isTrackActive(song) && playerStore.isPlaying ? 'ph:pause-fill' : 'ph:play-fill'
                  "
                  class="artist-insight-card__track-play" />
              </button>
            </div>
          </div>

          <div
            v-if="activeArtist.albums.length > 0"
            class="artist-insight-card__section is-revealed"
            data-reveal
            style="--reveal-delay: 240ms">
            <h4 class="artist-insight-card__panel-title">
              <AppIcon name="ph:vinyl-record-fill" />
              <span>{{ $t('player.artistInsights.discography') }}</span>
            </h4>
            <div class="artist-insight-card__albums">
              <NuxtLink
                v-for="album in activeArtist.albums"
                :key="album.id"
                :to="`/album/${encodeURIComponent(album.id)}`"
                class="artist-insight-card__album"
                @click="emit('navigate')">
                <div class="artist-insight-card__album-cover">
                  <img
                    v-if="album.thumbnailUrl"
                    :src="album.thumbnailUrl"
                    alt=""
                    referrerpolicy="no-referrer" />
                  <AppIcon v-else name="ph:vinyl-record" />
                </div>
                <span class="artist-insight-card__album-title">{{ album.title }}</span>
              </NuxtLink>
            </div>
          </div>
        </article>
      </Transition>
    </div>
  </section>
</template>

<style scoped lang="scss">
.artist-insights {
  position: relative;
  z-index: 2;
  width: 100%;
  padding: 2rem 2rem 5rem;
  background: linear-gradient(
    to bottom,
    rgba(0, 0, 0, 0.25) 0%,
    rgba(8, 10, 16, 0.88) 120px,
    rgba(8, 10, 16, 0.96) 100%
  );
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-top: 1px solid rgba(255, 255, 255, 0.08);

  &__inner {
    max-width: 1120px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 2rem;
  }

  &__top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
  }

  &__heading {
    font-size: 1.75rem;
    font-weight: 800;
    color: white;
    margin: 0;
    letter-spacing: -0.02em;
  }

  &__switcher {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  &__dots {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  &__dot {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    padding: 0;
    border: 2px solid rgba(255, 255, 255, 0.2);
    background: rgba(255, 255, 255, 0.08);
    color: rgba(255, 255, 255, 0.8);
    font-size: 0.75rem;
    font-weight: 700;
    overflow: hidden;
    cursor: pointer;
    opacity: 0.55;
    transition:
      opacity 0.2s,
      transform 0.2s,
      border-color 0.2s;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    &:hover {
      opacity: 0.9;
      transform: scale(1.06);
    }

    &--active {
      opacity: 1;
      border-color: var(--color-primary);
      transform: scale(1.1);
    }
  }

  &__counter {
    font-size: 0.85rem;
    font-weight: 700;
    color: rgba(255, 255, 255, 0.75);
    min-width: 2.5rem;
    text-align: center;
  }

  &__arrows {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  &__arrow-btn {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: rgba(255, 255, 255, 0.08);
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition:
      background 0.2s,
      transform 0.2s;

    &:hover {
      background: rgba(255, 255, 255, 0.2);
      transform: scale(1.05);
    }
  }

  &__loading {
    display: flex;
    justify-content: center;
    padding: 4rem 0;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 2.5rem;
  }
}

[data-reveal] {
  opacity: 0;
  transform: translateY(36px);
  transition:
    opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1) var(--reveal-delay, 0ms),
    transform 0.8s cubic-bezier(0.22, 1, 0.36, 1) var(--reveal-delay, 0ms);
}

[data-reveal].is-revealed {
  opacity: 1;
  transform: translateY(0);
}

.artist-insight-card {
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.09);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding-bottom: 1.75rem;

  &__header {
    position: relative;
    padding: 2rem;
    overflow: hidden;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  }

  &__banner {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: blur(24px) brightness(0.35) saturate(1.4);
    transform: scale(1.15);
    pointer-events: none;
  }

  &__header-content {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1.5rem;
    flex-wrap: wrap;
  }

  &__identity {
    display: flex;
    align-items: center;
    gap: 1.25rem;
    min-width: 0;
  }

  &__avatar {
    width: 84px;
    height: 84px;
    border-radius: 50%;
    overflow: hidden;
    flex-shrink: 0;
    background: rgba(255, 255, 255, 0.1);
    border: 2px solid rgba(255, 255, 255, 0.2);
    display: flex;
    align-items: center;
    justify-content: center;
    color: rgba(255, 255, 255, 0.7);
    font-size: 2rem;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__meta {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    min-width: 0;
  }

  &__name {
    margin: 0;
    font-size: 1.6rem;
    font-weight: 800;
    color: white;
    line-height: 1.2;
  }

  &__facts {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem 1.25rem;
  }

  &__fact {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.875rem;
    color: rgba(255, 255, 255, 0.75);
  }

  &__genres {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin-top: 0.15rem;
  }

  &__genre {
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: capitalize;
    padding: 0.2rem 0.65rem;
    border-radius: 9999px;
    background: rgba(255, 255, 255, 0.1);
    color: rgba(255, 255, 255, 0.9);
  }

  &__profile-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.65rem 1.15rem;
    border-radius: 9999px;
    background: rgba(255, 255, 255, 0.14);
    color: white;
    text-decoration: none;
    font-size: 0.875rem;
    font-weight: 600;
    border: 1px solid rgba(255, 255, 255, 0.16);
    transition:
      background 0.2s,
      transform 0.2s;

    &:hover {
      background: rgba(255, 255, 255, 0.24);
      transform: translateY(-2px);
    }
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.25rem;
    padding: 0 1.75rem;

    @media (max-width: 820px) {
      grid-template-columns: 1fr;
    }
  }

  &__panel {
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.07);
    border-radius: 1rem;
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }

  &__panel-title {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 1rem;
    font-weight: 700;
    color: white;
  }

  &__bio {
    margin: 0;
    font-size: 0.925rem;
    line-height: 1.65;
    color: rgba(255, 255, 255, 0.8);
    white-space: pre-line;
  }

  &__translation-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
    padding-top: 0.25rem;
  }

  &__translation-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.75rem;
    color: rgba(255, 255, 255, 0.55);
  }

  &__translation-toggle {
    background: transparent;
    border: none;
    padding: 0;
    color: var(--color-primary);
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 2px;

    &:hover {
      opacity: 0.85;
    }
  }

  &__empty {
    margin: 0;
    font-size: 0.9rem;
    color: rgba(255, 255, 255, 0.48);
  }

  &__links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: auto;
  }

  &__link-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.4rem 0.85rem;
    border-radius: 9999px;
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: rgba(255, 255, 255, 0.08);
    color: white;
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.2s;

    &:hover {
      background: rgba(255, 255, 255, 0.18);
    }
  }

  &__concerts {
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
  }

  &__concerts-empty {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
    flex: 1;
  }

  &__concert {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    padding: 0.65rem 0.75rem;
    border-radius: 0.75rem;
    background: rgba(255, 255, 255, 0.04);
  }

  &__concert-date {
    width: 44px;
    height: 44px;
    border-radius: 0.6rem;
    background: hsla(var(--color-primary-h), var(--color-primary-s), 55%, 0.22);
    border: 1px solid hsla(var(--color-primary-h), var(--color-primary-s), 60%, 0.4);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  &__concert-month {
    font-size: 0.625rem;
    font-weight: 700;
    color: rgba(255, 255, 255, 0.8);
    line-height: 1;
  }

  &__concert-day {
    font-size: 1rem;
    font-weight: 800;
    color: white;
    line-height: 1.15;
  }

  &__concert-info {
    flex: 1;
    min-width: 0;
  }

  &__concert-venue {
    font-size: 0.9rem;
    font-weight: 600;
    color: white;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__concert-location {
    font-size: 0.8rem;
    color: rgba(255, 255, 255, 0.65);
  }

  &__concert-btn {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    border: none;
    background: rgba(255, 255, 255, 0.1);
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 0.2s;

    &:hover {
      background: rgba(255, 255, 255, 0.22);
    }
  }

  &__section {
    padding: 0 1.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }

  &__tracks {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 0.65rem;
  }

  &__track {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.55rem 0.75rem;
    border-radius: 0.75rem;
    border: 1px solid rgba(255, 255, 255, 0.06);
    background: rgba(255, 255, 255, 0.03);
    color: white;
    text-align: left;
    cursor: pointer;
    transition:
      background 0.2s,
      transform 0.2s;

    &:hover {
      background: rgba(255, 255, 255, 0.1);
      transform: translateY(-2px);

      .artist-insight-card__track-play {
        opacity: 1;
      }
    }

    &--active {
      background: hsla(var(--color-primary-h), var(--color-primary-s), 55%, 0.14);
      border-color: hsla(var(--color-primary-h), var(--color-primary-s), 60%, 0.35);

      .artist-insight-card__track-title {
        color: var(--color-primary);
      }
    }
  }

  &__track-index {
    width: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    text-align: center;
    font-size: 0.8rem;
    color: rgba(255, 255, 255, 0.5);
    flex-shrink: 0;
  }

  &__track-thumb {
    width: 40px;
    height: 40px;
    border-radius: 0.4rem;
    object-fit: cover;
    flex-shrink: 0;
  }

  &__track-meta {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__track-title {
    font-size: 0.875rem;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__track-plays {
    font-size: 0.75rem;
    color: rgba(255, 255, 255, 0.55);
  }

  &__track-play {
    opacity: 0;
    font-size: 1rem;
    flex-shrink: 0;
    transition: opacity 0.2s;
  }

  &__albums {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(145px, 1fr));
    gap: 1rem;
  }

  &__album {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    text-decoration: none;
    color: white;
    padding: 0.6rem;
    border-radius: 0.85rem;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.06);
    transition:
      background 0.2s,
      transform 0.2s;

    &:hover {
      background: rgba(255, 255, 255, 0.1);
      transform: translateY(-3px);
    }
  }

  &__album-cover {
    width: 100%;
    aspect-ratio: 1;
    border-radius: 0.55rem;
    overflow: hidden;
    background: rgba(255, 255, 255, 0.08);
    display: flex;
    align-items: center;
    justify-content: center;
    color: rgba(255, 255, 255, 0.5);
    font-size: 2rem;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__album-title {
    font-size: 0.85rem;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

@media (max-width: 768px) {
  .artist-insights {
    padding: 1.5rem 1rem 4rem;
  }

  .artist-insight-card {
    &__header {
      padding: 1.25rem;
    }

    &__grid,
    &__section {
      padding: 0 1.25rem;
    }
  }
}

.artist-switch-enter-active,
.artist-switch-leave-active {
  transition:
    opacity 0.12s ease,
    transform 0.12s ease;
}

.artist-switch-enter-from {
  opacity: 0;
  transform: translateY(10px);
}

.artist-switch-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
</style>
