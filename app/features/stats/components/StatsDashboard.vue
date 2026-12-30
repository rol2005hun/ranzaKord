<script setup lang="ts">
import { useStatsStore } from '../stores/useStatsStore';

import type { SearchResult } from '../../search/types/search.types';

import WrappedExperience from './WrappedExperience.vue';
import StatsCollage from './StatsCollage.vue';

const statsStore = useStatsStore();

const { t } = useI18n();

const isWrappedOpen = ref(false);

const artistImages = ref<Record<string, string>>({});

watch(
  () => statsStore.topArtists,
  async (artists) => {
    if (!artists || artists.length === 0) return;

    const top10 = artists.slice(0, 10).filter((artist) => !artistImages.value[artist.name]);
    if (top10.length === 0) return;

    const results = await Promise.all(
      top10.map(async (artist) => {
        try {
          const data = await $fetch<SearchResult[]>(
            useApiUrl(`/api/search?q=${encodeURIComponent(artist.name)}&type=artist`)
          );
          if (Array.isArray(data) && data.length > 0 && data[0]?.thumbnailUrl) {
            return [artist.name, data[0].thumbnailUrl] as const;
          }
        } catch {
          void 0;
        }
        return null;
      })
    );

    const nextImages = { ...artistImages.value };
    for (const entry of results) {
      if (entry) {
        nextImages[entry[0]] = entry[1];
      }
    }
    artistImages.value = nextImages;
  },
  { immediate: true }
);

onMounted(() => {
  statsStore.fetchStats();
});

const totalHours = computed(() => Math.floor(statsStore.totalListeningSeconds / 3600));
const totalMinutes = computed(() => Math.floor((statsStore.totalListeningSeconds % 3600) / 60));

const topArtists = computed(() => statsStore.topArtists.slice(0, 10));
const topTracks = computed(() => statsStore.topTracks.slice(0, 10));

const summaryItems = computed(() => [
  { label: t('stats.metrics.totalPlays'), value: String(statsStore.overview.totalPlays) },
  { label: t('stats.metrics.uniqueTracks'), value: String(statsStore.overview.uniqueTracks) },
  { label: t('stats.metrics.uniqueArtists'), value: String(statsStore.overview.uniqueArtists) },
  {
    label: t('stats.metrics.communityRank'),
    value: t('stats.rankBadge', {
      rank: statsStore.community.rank,
      total: Math.max(1, statsStore.community.totalUsers)
    })
  }
]);

const player = usePlayer();

function isCurrentTrack(trackId: string): boolean {
  return player.currentTrack.value?.videoId === trackId;
}

function isTrackPlaying(trackId: string): boolean {
  return isCurrentTrack(trackId) && player.isPlaying.value;
}

function formatListenTime(seconds: number): string {
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}

function playTrack(index: number): void {
  const tracksToPlay = statsStore.topTracks.map((t) => ({
    videoId: t.trackId,
    title: t.title,
    artist: t.artist,
    thumbnailUrl: t.thumbnailUrl || '',
    durationSeconds: t.durationSeconds
  }));
  player.playQueue(tracksToPlay, index);
}
</script>

<template>
  <AppMusicPage :title="`${t('stats.title')} ${statsStore.year}`" :show-play-button="false">
    <template #fallback-icon>
      <StatsCollage
        v-if="statsStore.topArtists.length > 0"
        :artists="statsStore.topArtists"
        :images="artistImages" />
      <AppIcon v-else name="ph:chart-bar-duotone" />
    </template>

    <template #meta>
      <div class="stats-meta">
        <span>
          {{ t('stats.totalListeningTime') }}:
          <strong>
            <template v-if="totalHours > 0">{{ totalHours }} {{ t('stats.hours') }}</template>
            {{ totalMinutes }} {{ t('stats.minutes') }}
          </strong>
        </span>
        <button
          v-if="
            statsStore.topTracks.length > 0 && (useAuthStore().isDeveloper || isWrappedSeason())
          "
          id="open-wrapped-btn"
          type="button"
          class="stats-meta__button"
          @click="isWrappedOpen = true">
          <AppIcon name="ph:play-fill" />
          {{ t('stats.openWrapped') }}
        </button>
      </div>
    </template>

    <template #tracks>
      <div class="stats-dashboard">
        <div v-if="statsStore.isLoading" class="stats-dashboard__content" aria-hidden="true">
          <div class="stats-summary">
            <div v-for="item in summaryItems" :key="item.label" class="stats-summary__item">
              <AppSkeleton width="64px" height="30px" />
              <span class="stats-summary__label">{{ item.label }}</span>
            </div>
          </div>
          <section class="stats-section">
            <h2 class="stats-section__title">{{ t('stats.topArtists') }}</h2>
            <div class="stats-artists">
              <div v-for="item in 10" :key="item" class="stats-artist">
                <AppSkeleton
                  class="stats-artist__image"
                  width="100%"
                  height="auto"
                  border-radius="var(--radius-full)" />
                <AppSkeleton width="70%" height="16px" />
                <AppSkeleton width="45%" height="13px" />
              </div>
            </div>
          </section>
          <section class="stats-section">
            <h2 class="stats-section__title">{{ t('stats.topTracks') }}</h2>
            <div class="stats-list">
              <div v-for="item in 6" :key="item" class="stats-row">
                <span class="stats-row__rank">{{ item }}</span>
                <AppSkeleton width="44px" height="44px" border-radius="var(--radius-md)" />
                <div class="stats-row__info">
                  <AppSkeleton width="50%" height="16px" />
                  <AppSkeleton width="32%" height="13px" />
                </div>
              </div>
            </div>
          </section>
        </div>

        <div v-else-if="statsStore.topTracks.length === 0" class="stats-dashboard__empty">
          <AppIcon name="ph:music-notes-simple-duotone" />
          <p>{{ t('stats.empty') }}</p>
        </div>

        <div v-else class="stats-dashboard__content">
          <dl class="stats-summary">
            <div v-for="item in summaryItems" :key="item.label" class="stats-summary__item">
              <dd class="stats-summary__value">{{ item.value }}</dd>
              <dt class="stats-summary__label">{{ item.label }}</dt>
            </div>
          </dl>

          <section class="stats-section">
            <h2 class="stats-section__title">{{ t('stats.topArtists') }}</h2>
            <div class="stats-artists">
              <NuxtLink
                v-for="(artist, index) in topArtists"
                :key="artist.name"
                :to="`/artist/${encodeURIComponent(artist.name)}`"
                class="stats-artist stats-artist--link">
                <NuxtImg
                  v-if="artistImages[artist.name]"
                  :src="artistImages[artist.name]"
                  alt=""
                  class="stats-artist__image"
                  width="200"
                  height="200" />
                <div v-else class="stats-artist__image stats-artist__image--placeholder">
                  <AppIcon name="ph:microphone-stage-fill" />
                </div>
                <span class="stats-artist__name">{{ index + 1 }}. {{ artist.name }}</span>
                <span class="stats-artist__plays">
                  {{ t('stats.plays', { count: artist.playCount }) }}
                </span>
              </NuxtLink>
            </div>
          </section>

          <div class="stats-columns">
            <section class="stats-section">
              <h2 class="stats-section__title">{{ t('stats.topTracks') }}</h2>
              <div class="stats-list">
                <div
                  v-for="(track, index) in topTracks"
                  :key="track.trackId"
                  class="stats-row stats-row--playable"
                  :class="{ 'stats-row--active': isCurrentTrack(track.trackId) }"
                  @click="playTrack(index)">
                  <div class="stats-row__rank">
                    <AppPlayingIndicator
                      v-if="isTrackPlaying(track.trackId)"
                      class="stats-row__rank-content" />
                    <span v-else class="stats-row__rank-content">{{ index + 1 }}</span>
                    <button
                      type="button"
                      class="stats-row__play"
                      :aria-label="
                        isTrackPlaying(track.trackId) ? t('player.pause') : t('player.play')
                      ">
                      <AppSpinner
                        v-if="isCurrentTrack(track.trackId) && player.isLoading.value"
                        size="sm" />
                      <AppIcon
                        v-else
                        :name="isTrackPlaying(track.trackId) ? 'ph:pause-fill' : 'ph:play-fill'" />
                    </button>
                  </div>
                  <NuxtImg
                    v-if="track.thumbnailUrl"
                    :src="track.thumbnailUrl"
                    alt=""
                    class="stats-row__image"
                    width="44"
                    height="44"
                    loading="lazy" />
                  <div v-else class="stats-row__image stats-row__image--placeholder">
                    <AppIcon name="ph:music-note-bold" />
                  </div>
                  <div class="stats-row__info">
                    <span class="stats-row__title">{{ track.title }}</span>
                    <span class="stats-row__subtitle"><AppTrackArtists :track="track" /></span>
                  </div>
                  <span class="stats-row__value">
                    {{ t('stats.plays', { count: track.playCount }) }}
                  </span>
                </div>
              </div>
            </section>

            <section v-if="statsStore.community.leaderboard.length > 0" class="stats-section">
              <h2 class="stats-section__title">{{ t('stats.leaderboardTitle') }}</h2>
              <div class="stats-list">
                <div
                  v-for="entry in statsStore.community.leaderboard"
                  :key="entry.userId"
                  class="stats-row"
                  :class="{ 'stats-row--me': entry.isCurrentUser }">
                  <span class="stats-row__rank">{{ entry.rank }}</span>
                  <img
                    v-if="entry.picture"
                    :src="entry.picture"
                    alt=""
                    class="stats-row__image stats-row__image--round" />
                  <div
                    v-else
                    class="stats-row__image stats-row__image--round stats-row__image--placeholder">
                    {{ entry.name.charAt(0).toUpperCase() }}
                  </div>
                  <div class="stats-row__info">
                    <span class="stats-row__title">
                      {{ entry.name }}
                      <template v-if="entry.isCurrentUser">({{ t('stats.youTag') }})</template>
                    </span>
                    <span class="stats-row__subtitle">
                      {{ t('stats.plays', { count: entry.totalPlays }) }}
                    </span>
                  </div>
                  <span class="stats-row__value">
                    {{ formatListenTime(entry.totalListenSeconds) }}
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </template>
  </AppMusicPage>

  <Transition name="wrapped-fade">
    <WrappedExperience
      v-if="isWrappedOpen"
      :top-tracks="statsStore.topTracks"
      :top-artists="statsStore.topArtists"
      :total-listening-seconds="statsStore.totalListeningSeconds"
      :overview="statsStore.overview"
      :community="statsStore.community"
      @close="isWrappedOpen = false" />
  </Transition>
</template>

<style scoped lang="scss">
.wrapped-fade-enter-active,
.wrapped-fade-leave-active {
  transition: opacity 0.35s ease;
}

.wrapped-fade-enter-from,
.wrapped-fade-leave-to {
  opacity: 0;
}

.stats-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3) var(--space-5);
  font-size: var(--text-sm);
  color: var(--color-text-secondary);

  strong {
    font-weight: var(--font-weight-semibold);
    color: var(--color-text-primary);
  }

  &__button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-4);
    border: none;
    border-radius: var(--radius-full);
    background: var(--color-primary);
    color: var(--color-primary-foreground);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    white-space: nowrap;
    cursor: pointer;
    transition: background var(--transition-fast);

    &:hover {
      background: var(--color-primary-hover);
    }
  }
}

.stats-dashboard {
  box-sizing: border-box;
  width: 100%;
  padding: var(--space-3) var(--space-6) var(--space-8);

  @media (max-width: 768px) {
    padding: var(--space-3) var(--space-4) var(--space-8);
  }

  &__content {
    display: flex;
    flex-direction: column;
    gap: var(--space-10);
    min-width: 0;
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: var(--space-16) 0;
    color: var(--color-text-secondary);

    svg {
      margin-bottom: var(--space-4);
      font-size: 3rem;
      opacity: 0.5;
    }
  }
}

.stats-summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-5) var(--space-4);
  margin: 0;
  padding: var(--space-5) 0;
  border-block: 1px solid var(--color-border);

  @media (max-width: 768px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  &__item {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
  }

  &__value {
    margin: 0;
    font-size: var(--text-2xl);
    font-weight: var(--font-weight-bold);
    line-height: var(--leading-tight);
    color: var(--color-text-primary);
    font-variant-numeric: tabular-nums;
  }

  &__label {
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
  }
}

.stats-section {
  min-width: 0;

  &__title {
    margin: 0 0 var(--space-4);
    font-size: var(--text-2xl);
    font-weight: var(--font-weight-bold);
    color: var(--color-text-primary);

    @media (max-width: 600px) {
      font-size: var(--text-xl);
    }
  }
}

.stats-artists {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--space-4);

  @media (min-width: 1400px) {
    grid-template-columns: repeat(10, minmax(0, 1fr));
  }

  @media (max-width: 768px) {
    grid-template-columns: none;
    grid-auto-columns: 116px;
    grid-auto-flow: column;
    overflow-x: auto;
    scrollbar-width: none;
  }
}

.stats-artist {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-1);
  min-width: 0;
  color: inherit;
  text-align: center;
  text-decoration: none;

  &--link:hover &__name {
    text-decoration: underline;
  }

  &__image {
    display: block;
    width: 100%;
    max-width: 160px;
    height: auto;
    aspect-ratio: 1;
    margin-bottom: var(--space-2);
    border-radius: var(--radius-full);
    object-fit: cover;

    &--placeholder {
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--color-surface-raised);
      color: var(--color-text-secondary);
      font-size: var(--text-3xl);
    }
  }

  &__name {
    width: 100%;
    overflow: hidden;
    font-size: var(--text-base);
    font-weight: var(--font-weight-semibold);
    color: var(--color-text-primary);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__plays {
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
  }
}

.stats-columns {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: var(--space-10);

  @media (max-width: 1024px) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.stats-list {
  display: flex;
  flex-direction: column;
}

.stats-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  padding: var(--space-2) var(--space-3) var(--space-2) 0;
  border-radius: var(--radius-lg);
  transition: background var(--transition-fast);

  &--playable {
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover);
    }
  }

  &--me {
    background: var(--color-surface-hover);
  }

  &__rank {
    position: relative;
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    font-size: var(--text-base);
    color: var(--color-text-secondary);
    font-variant-numeric: tabular-nums;
  }

  &__play {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    background: transparent;
    color: var(--color-text-primary);
    font-size: var(--text-lg);
    cursor: pointer;
    opacity: 0;
  }

  &--playable:hover &__play,
  &__play:focus-visible {
    opacity: 1;
  }

  &--playable:hover &__rank-content,
  &__rank:has(:focus-visible) &__rank-content {
    opacity: 0;
  }

  &__image {
    flex-shrink: 0;
    width: 44px;
    height: 44px;
    border-radius: var(--radius-md);
    object-fit: cover;

    &--round {
      border-radius: var(--radius-full);
    }

    &--placeholder {
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--color-surface-raised);
      color: var(--color-text-secondary);
      font-weight: var(--font-weight-semibold);
    }
  }

  &__info {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__title,
  &__subtitle {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__title {
    font-size: var(--text-base);
    font-weight: var(--font-weight-medium);
    color: var(--color-text-primary);
  }

  &--active &__title {
    color: var(--color-primary-hover);
  }

  &__subtitle,
  &__value {
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
  }

  &__value {
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
  }
}
</style>
