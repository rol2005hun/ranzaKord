<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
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

const podiumArtists = computed(() => statsStore.topArtists.slice(0, 3));
const restArtists = computed(() => statsStore.topArtists.slice(3, 10));
const maxTrackPlays = computed(() =>
  Math.max(1, ...statsStore.topTracks.slice(0, 10).map((track) => track.playCount))
);

function trackBarWidth(playCount: number): string {
  return `${Math.max(6, Math.round((playCount / maxTrackPlays.value) * 100))}%`;
}

const player = usePlayer();

function playTrack(index: number) {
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
      <div class="stats-header-meta">
        <span class="stats-header-meta__label">{{ t('stats.totalListeningTime') }}</span>
        <div class="stats-header-meta__value">
          <span v-if="totalHours > 0">
            {{ totalHours }}
            <small>{{ t('stats.hours') }}</small>
          </span>
          <span>
            {{ totalMinutes }}
            <small>{{ t('stats.minutes') }}</small>
          </span>
        </div>
        <button
          v-if="
            statsStore.topTracks.length > 0 && (useAuthStore().isDeveloper || isWrappedSeason())
          "
          id="open-wrapped-btn"
          class="stats-header-meta__wrapped-btn"
          @click="isWrappedOpen = true">
          {{ t('stats.openWrapped') }}
        </button>
      </div>
    </template>

    <template #tracks>
      <div class="stats-dashboard">
        <div
          v-if="statsStore.isLoading"
          class="stats-dashboard__content stats-dashboard__skeleton"
          aria-hidden="true">
          <section class="stats-bento">
            <div class="stats-bento__card">
              <AppIcon name="ph:play-circle-duotone" class="stats-bento__icon" />
              <AppSkeleton width="56px" height="24px" />
              <span class="stats-bento__label">{{ t('stats.metrics.totalPlays') }}</span>
            </div>
            <div class="stats-bento__card">
              <AppIcon name="ph:music-notes-duotone" class="stats-bento__icon" />
              <AppSkeleton width="56px" height="24px" />
              <span class="stats-bento__label">{{ t('stats.metrics.uniqueTracks') }}</span>
            </div>
            <div class="stats-bento__card">
              <AppIcon name="ph:microphone-stage-duotone" class="stats-bento__icon" />
              <AppSkeleton width="56px" height="24px" />
              <span class="stats-bento__label">{{ t('stats.metrics.uniqueArtists') }}</span>
            </div>
            <div class="stats-bento__card stats-bento__card--accent">
              <AppIcon name="ph:trophy-duotone" class="stats-bento__icon" />
              <AppSkeleton width="68px" height="24px" />
              <AppSkeleton width="72px" height="14px" />
            </div>
          </section>

          <section class="stats-section stats-section--artists">
            <h2 class="stats-section__title">
              <AppIcon name="ph:microphone-stage-duotone" />
              {{ t('stats.topArtists') }}
            </h2>
            <div class="stats-list">
              <div v-for="item in 6" :key="item" class="stats-artist stats-artist--skeleton">
                <span class="stats-artist__rank">#{{ item }}</span>
                <AppSkeleton
                  class="stats-artist__image"
                  width="40px"
                  height="40px"
                  border-radius="var(--radius-full)" />
                <div class="stats-artist__info">
                  <AppSkeleton width="58%" height="16px" />
                  <AppSkeleton width="34%" height="13px" />
                </div>
              </div>
            </div>
          </section>

          <section class="stats-section stats-section--tracks">
            <h2 class="stats-section__title">
              <AppIcon name="ph:music-notes-duotone" />
              {{ t('stats.topTracks') }}
            </h2>
            <div class="stats-list">
              <div v-for="item in 8" :key="item" class="stats-track stats-track--skeleton">
                <div class="stats-track__rank-wrapper">
                  <span class="stats-track__rank">#{{ item }}</span>
                </div>
                <AppSkeleton
                  class="stats-track__skeleton-cover"
                  width="40px"
                  height="40px"
                  border-radius="var(--radius-md)" />
                <div class="stats-track__info">
                  <AppSkeleton width="50%" height="16px" />
                  <AppSkeleton width="32%" height="13px" />
                </div>
                <AppSkeleton width="64px" height="14px" />
              </div>
            </div>
          </section>
        </div>

        <div v-else-if="statsStore.topTracks.length === 0" class="stats-dashboard__empty">
          <AppIcon name="ph:music-notes-simple-duotone" />
          <p>{{ t('stats.empty') }}</p>
        </div>

        <div v-else class="stats-dashboard__content">
          <section class="stats-bento">
            <div class="stats-bento__card">
              <AppIcon name="ph:play-circle-duotone" class="stats-bento__icon" />
              <span class="stats-bento__value">{{ statsStore.overview.totalPlays }}</span>
              <span class="stats-bento__label">{{ t('stats.metrics.totalPlays') }}</span>
            </div>
            <div class="stats-bento__card">
              <AppIcon name="ph:music-notes-duotone" class="stats-bento__icon" />
              <span class="stats-bento__value">{{ statsStore.overview.uniqueTracks }}</span>
              <span class="stats-bento__label">{{ t('stats.metrics.uniqueTracks') }}</span>
            </div>
            <div class="stats-bento__card">
              <AppIcon name="ph:microphone-stage-duotone" class="stats-bento__icon" />
              <span class="stats-bento__value">{{ statsStore.overview.uniqueArtists }}</span>
              <span class="stats-bento__label">{{ t('stats.metrics.uniqueArtists') }}</span>
            </div>
            <div class="stats-bento__card stats-bento__card--accent">
              <AppIcon name="ph:trophy-duotone" class="stats-bento__icon" />
              <span class="stats-bento__value">
                {{
                  t('stats.rankBadge', {
                    rank: statsStore.community.rank,
                    total: Math.max(1, statsStore.community.totalUsers)
                  })
                }}
              </span>
              <span class="stats-bento__label">
                {{ t('stats.topPercentBadge', { percent: statsStore.community.topPercentile }) }}
              </span>
            </div>
          </section>

          <section class="stats-section stats-section--artists">
            <h2 class="stats-section__title">
              <AppIcon name="ph:microphone-stage-duotone" />
              {{ t('stats.topArtists') }}
            </h2>
            <div class="stats-podium">
              <NuxtLink
                v-for="(artist, index) in podiumArtists"
                :key="artist.name"
                :to="`/artist/${encodeURIComponent(artist.name)}`"
                class="stats-podium__item"
                :class="`stats-podium__item--${index + 1}`">
                <div class="stats-podium__avatar-wrap">
                  <NuxtImg
                    v-if="artistImages[artist.name]"
                    :src="artistImages[artist.name]"
                    :alt="artist.name"
                    class="stats-podium__avatar"
                    width="96"
                    height="96"
                    loading="eager" />
                  <div v-else class="stats-podium__avatar stats-podium__avatar--placeholder">
                    <AppIcon name="ph:microphone-stage-fill" />
                  </div>
                  <span class="stats-podium__badge">{{ index + 1 }}</span>
                </div>
                <span class="stats-podium__name">{{ artist.name }}</span>
                <span class="stats-podium__plays">
                  {{ t('stats.plays', { count: artist.playCount }) }}
                </span>
              </NuxtLink>
            </div>
            <div v-if="restArtists.length > 0" class="stats-list">
              <NuxtLink
                v-for="(artist, index) in restArtists"
                :key="artist.name"
                :to="`/artist/${encodeURIComponent(artist.name)}`"
                class="stats-artist">
                <span class="stats-artist__rank">#{{ index + 4 }}</span>
                <NuxtImg
                  v-if="artistImages[artist.name]"
                  :src="artistImages[artist.name]"
                  :alt="artist.name"
                  class="stats-artist__image"
                  width="40"
                  height="40"
                  loading="eager" />
                <div v-else class="stats-artist__image stats-artist__image--placeholder">
                  <AppIcon name="ph:microphone-stage-fill" />
                </div>
                <div class="stats-artist__info">
                  <span class="stats-artist__name">{{ artist.name }}</span>
                  <span class="stats-artist__plays">
                    {{ t('stats.plays', { count: artist.playCount }) }}
                  </span>
                </div>
              </NuxtLink>
            </div>
          </section>

          <section class="stats-section stats-section--tracks">
            <h2 class="stats-section__title">
              <AppIcon name="ph:music-notes-duotone" />
              {{ t('stats.topTracks') }}
            </h2>
            <div class="stats-list">
              <div
                v-for="(track, index) in statsStore.topTracks.slice(0, 10)"
                :key="track.trackId"
                class="stats-track"
                :class="{
                  'stats-track--active': player.currentTrack.value?.videoId === track.trackId
                }"
                @click="playTrack(index)">
                <div class="stats-track__rank-wrapper">
                  <div
                    v-if="
                      player.currentTrack.value?.videoId === track.trackId && player.isPlaying.value
                    "
                    class="stats-track__playing-indicator">
                    <AppPlayingIndicator />
                  </div>
                  <span
                    v-else
                    class="stats-track__rank"
                    :class="{
                      'stats-track__rank--active':
                        player.currentTrack.value?.videoId === track.trackId
                    }">
                    <template v-if="player.currentTrack.value?.videoId === track.trackId">
                      <AppIcon name="ph:music-notes" class="text-primary" />
                    </template>
                    <template v-else>#{{ index + 1 }}</template>
                  </span>

                  <button
                    class="stats-track__play-btn"
                    :aria-label="
                      player.currentTrack.value?.videoId === track.trackId && player.isPlaying.value
                        ? t('player.pause')
                        : t('player.play')
                    ">
                    <AppSpinner
                      v-if="
                        player.currentTrack.value?.videoId === track.trackId &&
                        player.isLoading.value
                      "
                      size="sm" />
                    <AppIcon
                      v-else-if="
                        player.currentTrack.value?.videoId === track.trackId &&
                        player.isPlaying.value
                      "
                      name="ph:pause-fill" />
                    <AppIcon v-else name="ph:play-fill" />
                  </button>
                </div>
                <NuxtImg
                  v-if="track.thumbnailUrl"
                  :src="track.thumbnailUrl"
                  :alt="track.title"
                  class="stats-track__image"
                  width="48"
                  height="48"
                  loading="lazy" />
                <div v-else class="stats-track__image stats-track__image--placeholder">
                  <AppIcon name="ph:music-note-bold" />
                </div>

                <div class="stats-track__info">
                  <span class="stats-track__title">{{ track.title }}</span>
                  <span class="stats-track__artist"><AppTrackArtists :track="track" /></span>
                  <div class="stats-track__bar" aria-hidden="true">
                    <span :style="{ width: trackBarWidth(track.playCount) }"></span>
                  </div>
                </div>

                <div class="stats-track__stats">
                  <span class="stats-track__plays">
                    {{ t('stats.plays', { count: track.playCount }) }}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section
            v-if="statsStore.community.leaderboard.length > 0"
            class="stats-section stats-section--community">
            <h2 class="stats-section__title">
              <AppIcon name="ph:trophy-duotone" />
              {{ t('stats.leaderboardTitle') }}
            </h2>
            <div class="stats-list">
              <div
                v-for="entry in statsStore.community.leaderboard"
                :key="entry.userId"
                class="stats-leader"
                :class="{ 'stats-leader--me': entry.isCurrentUser }">
                <span class="stats-leader__rank">#{{ entry.rank }}</span>
                <div class="stats-leader__avatar">
                  <img v-if="entry.picture" :src="entry.picture" :alt="entry.name" />
                  <span v-else>{{ entry.name.charAt(0).toUpperCase() }}</span>
                </div>
                <div class="stats-leader__info">
                  <span class="stats-leader__name">
                    {{ entry.name }}
                    <span v-if="entry.isCurrentUser" class="stats-leader__you">
                      {{ t('stats.youTag') }}
                    </span>
                  </span>
                  <span class="stats-leader__plays">
                    {{ t('stats.plays', { count: entry.totalPlays }) }}
                  </span>
                </div>
                <span class="stats-leader__time">
                  {{ Math.floor(entry.totalListenSeconds / 3600) }}h
                  {{ Math.floor((entry.totalListenSeconds % 3600) / 60) }}m
                </span>
              </div>
            </div>
          </section>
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
.stats-header-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-3) var(--space-4);
  max-width: 100%;

  @media (max-width: 600px) {
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-start;
    text-align: left;
    gap: var(--space-1);
    width: 100%;
  }

  &__label {
    text-transform: uppercase;
    font-size: var(--text-xs);
    font-weight: 700;
    letter-spacing: 1px;
    color: var(--color-text-secondary);
  }

  &__value {
    font-size: var(--text-2xl);
    font-weight: 900;
    display: flex;
    gap: var(--space-2);
    align-items: baseline;
    color: var(--color-primary);
    letter-spacing: -0.02em;

    small {
      font-size: var(--text-sm);
      font-weight: 500;
      color: var(--color-text-secondary);
      margin-left: 2px;
    }
  }

  &__wrapped-btn {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-full);
    border: none;
    background: linear-gradient(
      135deg,
      var(--color-primary),
      hsl(calc(var(--color-primary-h) + 40), var(--color-primary-s), 58%)
    );
    color: var(--color-primary-foreground);
    box-shadow: 0 6px 20px hsla(var(--color-primary-h), var(--color-primary-s), 50%, 0.35);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
    white-space: nowrap;

    &:hover {
      transform: scale(1.04);
      box-shadow: 0 8px 26px hsla(var(--color-primary-h), var(--color-primary-s), 50%, 0.5);
    }

    &:active {
      transform: scale(0.97);
    }
  }
}

.wrapped-fade-enter-active,
.wrapped-fade-leave-active {
  transition: opacity 0.35s ease;
}

.wrapped-fade-enter-from,
.wrapped-fade-leave-to {
  opacity: 0;
}

.stats-dashboard {
  padding: var(--space-3) var(--space-6) var(--space-8);
  width: 100%;
  box-sizing: border-box;

  @media (max-width: 768px) {
    padding: var(--space-3) var(--space-4) var(--space-8);
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: var(--space-16) 0;
    color: var(--color-text-secondary);

    svg {
      font-size: 3rem;
      margin-bottom: var(--space-4);
      opacity: 0.5;
    }
  }

  &__content {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
    gap: var(--space-5);
    width: 100%;
    min-width: 0;

    @media (max-width: 1024px) {
      grid-template-columns: 1fr;
    }

    @media (max-width: 600px) {
      gap: var(--space-4);
    }
  }
}

.stats-section {
  background: linear-gradient(
    160deg,
    color-mix(in srgb, var(--color-primary) 7%, var(--color-surface)) 0%,
    var(--color-surface) 55%
  );
  border-radius: var(--radius-xl);
  padding: var(--space-5);
  border: 1px solid var(--color-border);
  min-width: 0;
  align-self: start;

  @media (max-width: 600px) {
    padding: var(--space-4);
  }

  &__title {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    font-size: var(--text-sm);
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    margin: 0 0 var(--space-5) 0;
    color: var(--color-text-secondary);

    svg {
      font-size: 1.25rem;
      color: var(--color-primary);
    }
  }
}

.stats-podium {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: end;
  gap: var(--space-3);
  margin-bottom: var(--space-5);

  &__item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    min-width: 0;
    padding: var(--space-3) var(--space-2) var(--space-4);
    border-radius: var(--radius-xl);
    text-decoration: none;
    color: inherit;
    background: color-mix(in srgb, var(--color-text-primary) 4%, transparent);
    transition:
      transform var(--transition-fast),
      background var(--transition-fast);

    &:hover {
      transform: translateY(-3px);
      background: color-mix(in srgb, var(--color-text-primary) 8%, transparent);
    }

    &--1 {
      order: 2;
      padding-top: var(--space-5);
      background: linear-gradient(
        180deg,
        color-mix(in srgb, var(--color-primary) 22%, transparent),
        color-mix(in srgb, var(--color-text-primary) 4%, transparent)
      );
      box-shadow: 0 10px 30px color-mix(in srgb, var(--color-primary) 22%, transparent);
    }

    &--2 {
      order: 1;
    }

    &--3 {
      order: 3;
    }
  }

  &__avatar-wrap {
    position: relative;
    margin-bottom: var(--space-2);
  }

  &__avatar {
    width: 64px;
    height: 64px;
    border-radius: var(--radius-full);
    object-fit: cover;
    display: block;
    border: 2px solid var(--color-surface-raised);

    &--placeholder {
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--color-surface-raised);
      color: var(--color-text-secondary);
      font-size: 1.5rem;
    }
  }

  &__item--1 &__avatar {
    width: 84px;
    height: 84px;
    border-color: var(--color-primary);

    @media (max-width: 420px) {
      width: 68px;
      height: 68px;
    }
  }

  &__item--2 &__avatar,
  &__item--3 &__avatar {
    @media (max-width: 420px) {
      width: 52px;
      height: 52px;
    }
  }

  &__badge {
    position: absolute;
    bottom: -6px;
    left: 50%;
    transform: translateX(-50%);
    min-width: 22px;
    height: 22px;
    padding: 0 6px;
    border-radius: var(--radius-full);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--text-xs);
    font-weight: 900;
    background: var(--color-surface-raised);
    color: var(--color-text-primary);
    border: 2px solid var(--color-surface);
  }

  &__item--1 &__badge {
    background: var(--color-primary);
    color: var(--color-primary-foreground);
  }

  &__name {
    width: 100%;
    text-align: center;
    font-weight: 700;
    font-size: var(--text-sm);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__plays {
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
    text-align: center;
  }
}

.stats-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.stats-artist {
  display: flex;
  align-items: center;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--color-text-primary) 3%, transparent);
  transition: all 0.2s ease;
  min-width: 0;
  text-decoration: none;
  color: inherit;
  cursor: pointer;

  &:hover {
    background: color-mix(in srgb, var(--color-text-primary) 7%, transparent);
    transform: translateX(4px);
  }

  &--skeleton {
    cursor: default;

    &:hover {
      background: rgba(255, 255, 255, 0.02);
      transform: none;
    }
  }

  &__rank {
    font-weight: 800;
    color: var(--color-text-secondary);
    width: 40px;
    margin-right: var(--space-1);
    font-size: var(--text-base);
    font-variant-numeric: tabular-nums;
  }

  &__info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  &__name {
    font-weight: 600;
    font-size: var(--text-base);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__plays {
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
  }
}

.stats-artist__image {
  border-radius: var(--radius-full);
  margin-right: var(--space-4);
  object-fit: cover;
  width: 40px;
  height: 40px;
  flex-shrink: 0;

  &--placeholder {
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--color-surface-raised);
    color: var(--color-text-secondary);
  }
}

.stats-track {
  display: flex;
  align-items: center;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--color-text-primary) 3%, transparent);
  transition: all 0.2s ease;
  cursor: pointer;
  position: relative;
  overflow: hidden;
  min-width: 0;

  &:hover {
    background: var(--color-surface-hover);

    .stats-track__play-btn {
      opacity: 1;
      transform: scale(1);
    }
    .stats-track__rank {
      opacity: 0;
    }
    .stats-track__playing-indicator {
      opacity: 0;
    }
  }

  &__rank-wrapper {
    position: relative;
    width: 48px;
    height: 40px;
    margin-right: var(--space-2);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  &__playing-indicator {
    display: flex;
    transition: opacity 0.2s ease;
  }

  &__rank {
    font-weight: 800;
    color: var(--color-text-secondary);
    font-size: var(--text-base);
    font-variant-numeric: tabular-nums;
    transition: opacity 0.2s ease;

    &--active {
      color: var(--color-primary);
    }
  }

  &__bar {
    height: 3px;
    border-radius: var(--radius-full);
    background: color-mix(in srgb, var(--color-text-primary) 8%, transparent);
    overflow: hidden;
    margin-top: var(--space-1);

    span {
      display: block;
      height: 100%;
      border-radius: inherit;
      background: linear-gradient(
        90deg,
        var(--color-primary),
        color-mix(in srgb, var(--color-primary) 40%, transparent)
      );
    }
  }

  &__image {
    border-radius: var(--radius-md);
    margin-right: var(--space-4);
    object-fit: cover;
    width: 48px;
    height: 48px;
    flex-shrink: 0;

    &--placeholder {
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--color-surface-raised);
      color: var(--color-text-secondary);
      width: 48px;
      height: 48px;
      flex-shrink: 0;
    }
  }

  &__info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__title {
    font-weight: 600;
    font-size: var(--text-base);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__artist {
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__stats {
    text-align: right;
    margin-left: var(--space-4);
    margin-right: var(--space-4);
    flex-shrink: 0;

    @media (max-width: 640px) {
      display: none;
    }
  }

  &__plays {
    font-size: var(--text-sm);
    color: var(--color-primary);
    font-weight: 600;
    background: rgba(var(--color-primary-rgb), 0.1);
    padding: 2px 8px;
    border-radius: 12px;
  }

  &__play-btn {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-primary);
    background: transparent;
    border: none;
    font-size: 1.25rem;
    opacity: 0;
    transform: scale(0.8);
    transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);

    &:hover {
      transform: scale(1.1);
      color: var(--color-primary);
    }
  }
}

.stats-bento {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-3);

  @media (max-width: 768px) {
    grid-template-columns: repeat(2, 1fr);
  }

  &__card {
    position: relative;
    overflow: hidden;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xl);
    padding: var(--space-4) var(--space-4) var(--space-4);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    transition:
      transform var(--transition-fast),
      border-color var(--transition-fast);

    &:hover {
      transform: translateY(-2px);
      border-color: var(--color-border-hover);
    }

    &--accent {
      background: linear-gradient(
        135deg,
        var(--color-primary),
        hsl(calc(var(--color-primary-h) + 40), var(--color-primary-s), 52%)
      );
      border-color: transparent;
      box-shadow: 0 10px 28px hsla(var(--color-primary-h), var(--color-primary-s), 50%, 0.35);

      .stats-bento__icon {
        background: rgba(255, 255, 255, 0.2);
        color: var(--color-primary-foreground);
      }

      .stats-bento__value,
      .stats-bento__label {
        color: var(--color-primary-foreground);
      }
    }
  }

  &__icon {
    width: 36px;
    height: 36px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--radius-lg);
    background: color-mix(in srgb, var(--color-primary) 16%, transparent);
    font-size: 1.25rem;
    color: var(--color-primary);
    margin-bottom: var(--space-2);
  }

  &__value {
    font-size: var(--text-3xl);
    line-height: 1.1;
    font-weight: 900;
    letter-spacing: -0.02em;
    color: var(--color-text-primary);
    font-variant-numeric: tabular-nums;

    @media (max-width: 600px) {
      font-size: var(--text-2xl);
    }
  }

  &__label {
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
    font-weight: var(--font-weight-semibold);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
}

.stats-section--community {
  grid-column: 1 / -1;
}

.stats-artist {
  &--skeleton {
    cursor: default;

    &:hover {
      background: rgba(255, 255, 255, 0.02);
    }
  }
}

.stats-track {
  &--skeleton {
    cursor: default;

    &:hover {
      background: rgba(255, 255, 255, 0.02);
    }
  }

  &__skeleton-cover {
    flex-shrink: 0;
    margin-right: var(--space-4);
  }
}

.stats-leader {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  border: 1px solid var(--color-border);

  &--me {
    border-color: hsla(var(--color-primary-h), var(--color-primary-s), 60%, 0.45);
    background: hsla(var(--color-primary-h), var(--color-primary-s), 50%, 0.1);
  }

  &__rank {
    width: 28px;
    font-weight: var(--font-weight-bold);
    color: var(--color-text-secondary);
    font-variant-numeric: tabular-nums;
  }

  &__avatar {
    width: 36px;
    height: 36px;
    border-radius: var(--radius-full);
    overflow: hidden;
    background: var(--color-surface-hover);
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: var(--font-weight-bold);
    color: var(--color-text-primary);
    flex-shrink: 0;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  &__name {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    color: var(--color-text-primary);
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  &__you {
    font-size: 0.65rem;
    text-transform: uppercase;
    padding: 2px 6px;
    border-radius: var(--radius-full);
    background: var(--color-primary);
    color: var(--color-primary-foreground);
    font-weight: var(--font-weight-bold);
  }

  &__plays {
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
  }

  &__time {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-bold);
    color: var(--color-primary);
    font-variant-numeric: tabular-nums;
  }
}
</style>
