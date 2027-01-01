<script setup lang="ts">
import { useArtistImages } from '@/features/stats/composables/useArtistImages';

import type { WeeklyArtist, WeeklyRecap } from '../types/home.types';
import type { ArtistDetail } from '@/features/search/types/search.types';

import HomeRecapTile from './HomeRecapTile.vue';

const CLOSED_KEY = 'weekly-recap-closed';
const ARTIST_SONGS = 10;

const { t, locale } = useI18n({ useScope: 'global' });
const authStore = useAuthStore();
const player = usePlayer();
const playerStore = usePlayerStore();
const toast = useToast();
const { images: artistImages, load: loadArtistImages } = useArtistImages();

const recap = ref<WeeklyRecap | null>(null);
const isClosed = ref(false);
const loadingArtist = ref('');

function readClosedWeek(): string | null {
  try {
    return localStorage.getItem(CLOSED_KEY);
  } catch {
    return null;
  }
}

function formatTime(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return minutes < 60
    ? t('home.weekly.minutes', { count: minutes })
    : t('home.weekly.hours', {
        count: (minutes / 60).toLocaleString(locale.value, { maximumFractionDigits: 1 })
      });
}

const comparison = computed(() => {
  if (!recap.value || recap.value.previousSeconds < 60) return '';
  const difference = recap.value.seconds - recap.value.previousSeconds;
  if (Math.abs(difference) < 60) return t('home.weekly.same');
  return t(difference > 0 ? 'home.weekly.more' : 'home.weekly.less', {
    time: formatTime(Math.abs(difference))
  });
});

function close(): void {
  isClosed.value = true;
  try {
    localStorage.setItem(CLOSED_KEY, recap.value?.week ?? '');
  } catch {
    void 0;
  }
}

const artists = computed(() => {
  if (!recap.value) return [];
  const { topArtist, discovery } = recap.value;
  return [
    topArtist && {
      ...topArtist,
      label: t('home.weekly.topArtist', { count: topArtist.plays })
    },
    discovery && { ...discovery, label: t('home.weekly.discovery') }
  ].filter((artist) => artist !== null);
});
const isTopTrackActive = computed(
  () => !!recap.value?.topTrack && playerStore.currentTrack?.videoId === recap.value.topTrack.id
);

function isArtistActive(name: string): boolean {
  const context = playerStore.playbackContext;
  return context?.type === 'artist' && context.sourceId === name;
}

function playTopTrack(): void {
  const track = recap.value?.topTrack;
  if (!track) return;
  loadingArtist.value = '';
  if (isTopTrackActive.value) {
    player.togglePlay();
    return;
  }
  const { id, title, artist, thumbnailUrl, durationSeconds = 0 } = track;
  playerStore.playbackContext = null;
  player.playQueue([{ videoId: id, title, artist, thumbnailUrl, durationSeconds }], 0);
}

async function playArtist({ name }: WeeklyArtist): Promise<void> {
  if (isArtistActive(name)) {
    player.togglePlay();
    return;
  }
  loadingArtist.value = name;
  try {
    const { topSongs } = await $fetch<ArtistDetail>(useApiUrl('/api/artist'), {
      query: { id: name },
      headers: getAuthHeaders()
    });
    if (loadingArtist.value !== name) return;
    const songs = topSongs.slice(0, ARTIST_SONGS);
    if (songs.length === 0) {
      toast.danger(t('home.weekly.artistFailed'));
      return;
    }
    playerStore.playbackContext = {
      type: 'artist',
      sourceId: name,
      name,
      currentOffset: songs.length,
      totalItems: songs.length
    };
    player.playQueue(
      songs.map((song) => ({
        videoId: song.id,
        title: song.title,
        artist: song.artist,
        artists: song.artists,
        artistId: song.artistId,
        thumbnailUrl: song.thumbnailUrl,
        durationSeconds: song.durationSeconds ?? 0
      }))
    );
  } catch {
    if (loadingArtist.value === name) toast.danger(t('home.weekly.artistFailed'));
  } finally {
    if (loadingArtist.value === name) loadingArtist.value = '';
  }
}

onMounted(async () => {
  if (!authStore.currentUser || authStore.currentUser.isDemo) return;
  try {
    const loaded = await $fetch<WeeklyRecap | null>(useApiUrl('/api/home/weekly'), {
      headers: getAuthHeaders()
    });
    if (loaded?.week && loaded.week !== readClosedWeek()) {
      recap.value = loaded;
      void loadArtistImages([...new Set(artists.value.map(({ name }) => name))]);
    }
  } catch {
    recap.value = null;
  }
});
</script>

<template>
  <section v-if="recap && !isClosed" class="weekly-recap" :aria-label="$t('home.weekly.title')">
    <header class="weekly-recap__header">
      <h2 class="weekly-recap__title">{{ $t('home.weekly.title') }}</h2>
      <button
        type="button"
        class="weekly-recap__close"
        :aria-label="$t('core.actions.close')"
        @click="close">
        <AppIcon name="ph:x" />
      </button>
    </header>

    <div class="weekly-recap__items">
      <NuxtLink to="/stats" class="weekly-recap__time">
        <span class="weekly-recap__icon"><AppIcon name="ph:headphones" size="1.75rem" /></span>
        <span class="weekly-recap__text">
          <strong class="weekly-recap__value">{{ formatTime(recap.seconds) }}</strong>
          <span class="weekly-recap__label">{{ comparison || $t('home.weekly.listened') }}</span>
        </span>
      </NuxtLink>
      <HomeRecapTile
        v-for="artist in artists"
        :key="artist.name"
        is-round
        :name="artist.name"
        :label="artist.label"
        :image="artistImages[artist.name]"
        :to="`/artist/${encodeURIComponent(artist.name)}`"
        :is-active="isArtistActive(artist.name)"
        :is-playing="player.isPlaying.value"
        :is-loading="loadingArtist === artist.name"
        @play="playArtist(artist)" />
      <HomeRecapTile
        v-if="recap.topTrack"
        :name="recap.topTrack.title"
        :label="$t('home.weekly.topTrack', { count: recap.topTrack.playCount })"
        :image="recap.topTrack.thumbnailUrl"
        :is-active="isTopTrackActive"
        :is-playing="player.isPlaying.value"
        @play="playTopTrack" />
    </div>
  </section>
</template>

<style scoped lang="scss">
.weekly-recap {
  container: recap / inline-size;
  padding: var(--space-4) var(--space-5) var(--space-5);
  border-radius: var(--radius-xl);
  background: var(--card-surface, var(--color-surface));

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--space-3);
  }

  &__title {
    font-size: 1.125rem;
  }

  &__close {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    margin-right: calc(var(--space-3) * -1);
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--color-text-secondary);
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover);
      color: var(--color-text-primary);
    }
  }

  &__items {
    display: grid;
    gap: var(--space-4) var(--space-6);

    @container recap (min-width: 480px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    @container recap (min-width: 900px) {
      grid-auto-columns: minmax(0, 1fr);
      grid-auto-flow: column;
      grid-template-columns: none;
    }
  }

  &__time {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    color: var(--color-text-primary);
    text-decoration: none;

    &:hover .weekly-recap__value {
      text-decoration: underline;
    }
  }

  &__icon {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 64px;
    height: 64px;
    border-radius: var(--radius-md);
    background: var(--color-primary);
    color: var(--color-primary-foreground);
  }

  &__text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  &__value {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 1.125rem;
    font-weight: var(--font-weight-semibold);
  }

  &__label {
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }
}
</style>
