<script setup lang="ts">
import type { Ref } from 'vue';

import type {
  DailyMix,
  HomeDiscoveryData,
  RecommendedRadio
} from '@/features/home/types/home.types';
import type { SearchResult } from '@/features/search/types/search.types';

import HomeMixCard from './HomeMixCard.vue';
import HomeRadioCard from './HomeRadioCard.vue';
import HomeSectionSlider from './HomeSectionSlider.vue';

const { currentUser } = useAuth();
const themeStore = useThemeStore();

const isWalker = computed(() => themeStore.themeId === 'walker');
const isWc2026 = computed(() => false);
const isChristmas = computed(() => themeStore.themeId === 'christmas');

const {
  data: discoveryData,
  pending: discoveryPending,
  execute: executeDiscovery
} = useLazyFetch<HomeDiscoveryData>(() => useApiUrl('/api/home/discovery'), {
  headers: () => getAuthHeaders(),
  immediate: false
});

const {
  data: featuredTracksData,
  pending: featuredPending,
  execute: executeFeatured
} = useLazyFetch<SearchResult[]>(() => useApiUrl('/api/home/featured-tracks'), {
  headers: () => getAuthHeaders(),
  immediate: false
});

const {
  data: topTracks,
  pending: topTracksPending,
  execute: executeTopTracks
} = useLazyFetch<SearchResult[]>(() => useApiUrl('/api/home/top-tracks'), {
  headers: () => getAuthHeaders(),
  immediate: false
});

const {
  data: wcTracks,
  pending: wcPending,
  execute: executeWc
} = useLazyFetch<SearchResult[]>(() => useApiUrl('/api/search'), {
  query: { q: 'fifa world cup official songs', type: 'song' },
  immediate: false
});

const {
  data: christmasTracks,
  pending: christmasPending,
  execute: executeChristmas
} = useLazyFetch<SearchResult[]>(() => useApiUrl('/api/search'), {
  query: { q: 'christmas holiday songs hits', type: 'song' },
  immediate: false
});

if (!currentUser.value?.isDemo) {
  executeDiscovery();
}

watch(
  [isWalker, isWc2026, isChristmas],
  ([walker, wc, christmas]) => {
    if (currentUser.value?.isDemo) return;
    if (walker) {
      executeTopTracks();
    } else if (wc) {
      executeWc();
    } else if (christmas) {
      executeChristmas();
    } else {
      executeFeatured();
    }
  },
  { immediate: true }
);

const featuredTracks: Ref<SearchResult[] | null> = computed(() => {
  if (currentUser.value?.isDemo) {
    if (isChristmas.value) {
      return [
        {
          id: 'yXQViqx6GMY',
          title: 'All I Want for Christmas Is You',
          artist: 'Mariah Carey',
          thumbnailUrl: 'https://i.ytimg.com/vi/yXQViqx6GMY/hqdefault.jpg',
          durationSeconds: 242,
          type: 'song'
        },
        {
          id: 'E8gmARGvPlI',
          title: 'Last Christmas',
          artist: 'Wham!',
          thumbnailUrl: 'https://i.ytimg.com/vi/E8gmARGvPlI/hqdefault.jpg',
          durationSeconds: 264,
          type: 'song'
        }
      ];
    }
    return [
      {
        id: 'dQw4w9WgXcQ',
        title: 'Demo Track 1 (NCS)',
        artist: 'NCS Release',
        thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
        durationSeconds: 212,
        type: 'song'
      },
      {
        id: '2Vv-BfVoq4g',
        title: 'Demo Track 2 (Ed Sheeran Perfect Cover)',
        artist: 'Cover',
        thumbnailUrl: 'https://i.ytimg.com/vi/2Vv-BfVoq4g/hqdefault.jpg',
        durationSeconds: 260,
        type: 'song'
      }
    ];
  }
  let tracks: SearchResult[] | null = null;
  if (isWalker.value) tracks = topTracks.value ?? null;
  else if (isWc2026.value) tracks = wcTracks.value ?? null;
  else if (isChristmas.value) tracks = christmasTracks.value ?? null;
  else tracks = featuredTracksData.value ?? null;
  if (!Array.isArray(tracks)) return null;
  return tracks.map((t) => ({ ...t, type: t.type || 'song' }));
});

const dailyMixes = computed<DailyMix[]>(() => {
  if (currentUser.value?.isDemo) {
    return [
      {
        id: 'demo-mix-1',
        title: 'Napi mix 1',
        artistsSummary: 'NCS Release, Cover és még mások',
        thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
        color: '#10b981',
        tracks: featuredTracks.value || []
      }
    ];
  }
  if (!discoveryData.value || Array.isArray(discoveryData.value)) return [];
  return discoveryData.value.dailyMixes || [];
});

const radios = computed<RecommendedRadio[]>(() => {
  if (currentUser.value?.isDemo) {
    return [
      {
        id: 'demo-radio-1',
        title: 'NCS Release rádió',
        artist: 'NCS Release',
        subtitle: 'Cover és továbbiak...',
        thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
        color: '#ef4444',
        seedVideoId: 'dQw4w9WgXcQ',
        tracks: featuredTracks.value || []
      }
    ];
  }
  if (!discoveryData.value || Array.isArray(discoveryData.value)) return [];
  return discoveryData.value.radios || [];
});

const listenAgainTracks = computed<SearchResult[]>(() => {
  if (!discoveryData.value || Array.isArray(discoveryData.value)) return [];
  return discoveryData.value.listenAgain || [];
});

const pending = computed(() => {
  if (isWalker.value) return topTracksPending.value;
  if (isWc2026.value) return wcPending.value;
  if (isChristmas.value) return christmasPending.value;
  return featuredPending.value;
});

const recommendedTrack = computed(() => featuredTracks.value?.[0]);
const otherFeaturedTracks = computed(() => featuredTracks.value?.slice(1));

const { playQueue, togglePlay, currentTrack, startRadio, startDailyMix } = usePlayer();

function onPlayFromList(track: SearchResult, list?: SearchResult[]) {
  if (currentTrack.value?.videoId === track.id) {
    togglePlay();
    return;
  }
  const sourceList = list && list.length > 0 ? list : featuredTracks.value || [track];
  const tracksToPlay = sourceList.map((t: SearchResult) => ({
    videoId: t.id,
    title: t.title,
    artist: t.artist,
    thumbnailUrl: t.thumbnailUrl,
    durationSeconds: t.durationSeconds || 0
  }));
  const index = tracksToPlay.findIndex((t) => t.videoId === track.id);
  playQueue(tracksToPlay, index >= 0 ? index : 0);
}

function onPlayMix(mix: DailyMix) {
  if (mix.tracks.length > 0) {
    startDailyMix(mix.title, mix.tracks);
  }
}

function onPlayRadio(radio: RecommendedRadio) {
  const seedTrack = radio.tracks[0] || {
    id: radio.seedVideoId,
    type: 'song' as const,
    title: radio.title,
    artist: radio.artist,
    thumbnailUrl: radio.thumbnailUrl,
    durationSeconds: 0
  };
  startRadio(seedTrack, radio.title);
}
</script>

<template>
  <div class="home-dashboard">
    <section
      class="home-dashboard__hero"
      :class="{
        'home-dashboard__hero--christmas': isChristmas
      }">
      <div class="home-dashboard__hero-content">
        <i18n-t keypath="home.greeting" tag="p" class="home-dashboard__greeting" scope="global">
          <template #name>
            <span class="home-dashboard__greeting-name">
              {{ currentUser?.name ?? $t('home.guest') }}
            </span>
          </template>
        </i18n-t>
        <h1 v-if="isChristmas" class="home-dashboard__title">
          {{ $t('home.christmasTitle') }}
        </h1>
        <h1 v-else-if="false" class="home-dashboard__title">
          {{ $t('home.wcTitle') }}
        </h1>
        <h1 v-else class="home-dashboard__title">{{ $t('home.title') }}</h1>
        <p v-if="isChristmas" class="home-dashboard__subtitle">
          {{ $t('home.christmasSubtitle') }}
        </p>
        <p v-else-if="false" class="home-dashboard__subtitle">
          {{ $t('home.wcSubtitle') }}
        </p>
        <p v-else class="home-dashboard__subtitle">{{ $t('home.subtitle') }}</p>
      </div>
      <div class="home-dashboard__hero-visual">
        <ClientOnly>
          <div v-if="pending || !recommendedTrack" class="home-dashboard__skeleton-visual">
            <div class="skeleton skeleton--thumb" />
          </div>
          <TopResultCard
            v-else
            :result="recommendedTrack"
            class="home-dashboard__recommended-card"
            @play="onPlayFromList" />
          <template #fallback>
            <div class="home-dashboard__skeleton-visual">
              <div class="skeleton skeleton--thumb" />
            </div>
          </template>
        </ClientOnly>
      </div>
    </section>

    <ClientOnly>
      <section v-if="dailyMixes.length > 0 || discoveryPending" class="home-dashboard__section">
        <HomeSectionSlider variant="mixes">
          <template #header>
            <h2 class="home-dashboard__section-title">
              {{ $t('home.madeForYou') }}
            </h2>
          </template>
          <template v-if="discoveryPending">
            <div v-for="i in 6" :key="`mix-skel-${i}`" class="home-dashboard__mix-skeleton">
              <div class="skeleton skeleton--thumb" />
              <div class="home-dashboard__skeleton-info">
                <div class="skeleton skeleton--title" />
                <div class="skeleton skeleton--artist" />
              </div>
            </div>
          </template>
          <template v-else>
            <HomeMixCard v-for="mix in dailyMixes" :key="mix.id" :mix="mix" @play="onPlayMix" />
          </template>
        </HomeSectionSlider>
      </section>

      <template #fallback>
        <section class="home-dashboard__section">
          <HomeSectionSlider variant="mixes">
            <template #header>
              <h2 class="home-dashboard__section-title">
                {{ $t('home.madeForYou') }}
              </h2>
            </template>
            <div
              v-for="i in 6"
              :key="`mix-skel-fallback-${i}`"
              class="home-dashboard__mix-skeleton">
              <div class="skeleton skeleton--thumb" />
              <div class="home-dashboard__skeleton-info">
                <div class="skeleton skeleton--title" />
                <div class="skeleton skeleton--artist" />
              </div>
            </div>
          </HomeSectionSlider>
        </section>
      </template>
    </ClientOnly>

    <ClientOnly>
      <section v-if="radios.length > 0 || discoveryPending" class="home-dashboard__section">
        <HomeSectionSlider variant="radios">
          <template #header>
            <h2 class="home-dashboard__section-title">{{ $t('home.recommendedRadios') }}</h2>
            <p class="home-dashboard__section-desc">{{ $t('home.recommendedRadiosDesc') }}</p>
          </template>
          <template v-if="discoveryPending">
            <div v-for="i in 8" :key="`radio-skel-${i}`" class="home-dashboard__mix-skeleton">
              <div class="skeleton skeleton--thumb" />
              <div class="home-dashboard__skeleton-info">
                <div class="skeleton skeleton--title" />
                <div class="skeleton skeleton--artist" />
              </div>
            </div>
          </template>
          <template v-else>
            <HomeRadioCard
              v-for="radio in radios"
              :key="radio.id"
              :radio="radio"
              @play="onPlayRadio" />
          </template>
        </HomeSectionSlider>
      </section>

      <template #fallback>
        <section class="home-dashboard__section">
          <div class="home-dashboard__section-header">
            <div>
              <h2 class="home-dashboard__section-title">{{ $t('home.recommendedRadios') }}</h2>
              <p class="home-dashboard__section-desc">{{ $t('home.recommendedRadiosDesc') }}</p>
            </div>
          </div>
          <HomeSectionSlider variant="radios">
            <div
              v-for="i in 8"
              :key="`radio-skel-fallback-${i}`"
              class="home-dashboard__mix-skeleton">
              <div class="skeleton skeleton--thumb" />
              <div class="home-dashboard__skeleton-info">
                <div class="skeleton skeleton--title" />
                <div class="skeleton skeleton--artist" />
              </div>
            </div>
          </HomeSectionSlider>
        </section>
      </template>
    </ClientOnly>

    <ClientOnly>
      <section v-if="listenAgainTracks.length > 0" class="home-dashboard__section">
        <HomeSectionSlider variant="tracks">
          <template #header>
            <h2 class="home-dashboard__section-title">{{ $t('home.listenAgain') }}</h2>
          </template>
          <TrackCard
            v-for="track in listenAgainTracks"
            :key="`recent-${track.id}`"
            :track="track"
            @play="(t) => onPlayFromList(t, listenAgainTracks)" />
        </HomeSectionSlider>
      </section>
    </ClientOnly>

    <section class="home-dashboard__section">
      <ClientOnly>
        <HomeSectionSlider variant="tracks">
          <template #header>
            <h2 class="home-dashboard__section-title">
              {{ isChristmas ? $t('home.christmasFeatured') : $t('home.featured') }}
            </h2>
          </template>
          <template v-if="pending">
            <div v-for="i in 14" :key="i" class="home-dashboard__skeleton">
              <div class="skeleton skeleton--thumb" />
              <div class="home-dashboard__skeleton-info">
                <div class="skeleton skeleton--title" />
                <div class="skeleton skeleton--artist" />
              </div>
            </div>
          </template>
          <template v-else>
            <TrackCard
              v-for="track in otherFeaturedTracks"
              :key="track.id"
              :track="track"
              @play="(t) => onPlayFromList(t, otherFeaturedTracks || undefined)" />
          </template>
        </HomeSectionSlider>

        <template #fallback>
          <HomeSectionSlider variant="tracks">
            <template #header>
              <h2 class="home-dashboard__section-title">
                {{ isChristmas ? $t('home.christmasFeatured') : $t('home.featured') }}
              </h2>
            </template>
            <div v-for="i in 14" :key="i" class="home-dashboard__skeleton">
              <div class="skeleton skeleton--thumb" />
              <div class="home-dashboard__skeleton-info">
                <div class="skeleton skeleton--title" />
                <div class="skeleton skeleton--artist" />
              </div>
            </div>
          </HomeSectionSlider>
        </template>
      </ClientOnly>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.home-dashboard {
  padding: var(--space-8);

  &__hero {
    position: relative;
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: var(--space-8);
    padding: var(--space-6) var(--space-8);
    border-radius: var(--radius-xl);
    background: var(
      --gradient-hero,
      linear-gradient(135deg, var(--color-surface) 0%, var(--color-bg) 100%)
    );
    border: 1px solid var(--color-border);
    overflow: hidden;
    margin-bottom: var(--space-10);

    &--wc2026 {
      background:
        linear-gradient(135deg, rgba(3, 20, 14, 0.9) 0%, rgba(10, 33, 25, 0.8) 100%),
        url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="none" stroke="%23ffffff22" stroke-width="2"/><line x1="50" y1="0" x2="50" y2="100" stroke="%23ffffff22" stroke-width="2"/><rect x="0" y="25" width="20" height="50" fill="none" stroke="%23ffffff22" stroke-width="2"/><rect x="80" y="25" width="20" height="50" fill="none" stroke="%23ffffff22" stroke-width="2"/></svg>')
          center/150px;
      border: 1px solid var(--color-primary);
      box-shadow: 0 0 20px rgba(74, 222, 128, 0.2);
    }

    &--christmas {
      background:
        radial-gradient(ellipse at 85% 20%, rgba(225, 29, 72, 0.28) 0%, transparent 65%),
        radial-gradient(ellipse at 15% 80%, rgba(16, 185, 129, 0.2) 0%, transparent 65%),
        linear-gradient(135deg, #12241e 0%, #1a0f16 100%);
      border: 1px solid rgba(225, 29, 72, 0.35);
      box-shadow: 0 0 25px rgba(225, 29, 72, 0.15);
    }
  }

  &__hero-content {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }

  &__greeting {
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    font-weight: var(--font-weight-medium);
  }

  &__title {
    font-size: var(--text-3xl);
    font-weight: var(--font-weight-bold);
    color: var(--color-text-primary);
    line-height: var(--leading-tight);
  }

  &__subtitle {
    font-size: var(--text-lg);
    color: var(--color-text-secondary);
    max-width: 400px;
  }

  &__cta {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-6);
    background: var(--color-primary);
    color: #ffffff;
    border-radius: var(--radius-full);
    text-decoration: none;
    font-weight: var(--font-weight-semibold);
    font-size: var(--text-base);
    transition:
      background var(--transition-fast),
      transform var(--transition-fast),
      box-shadow var(--transition-fast);
    width: fit-content;

    &:hover {
      background: var(--color-primary-hover);
      transform: translateY(-2px);
      box-shadow: var(--glow-primary, var(--shadow-lg));
    }
  }

  &__hero-visual {
    position: relative;
    width: 320px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__recommended-card {
    width: 100%;
    box-shadow: var(--shadow-xl);
    transform: translateY(0);
    transition: transform var(--transition-normal);

    &:hover {
      transform: translateY(-4px);
    }
  }

  &__skeleton-visual {
    width: 100%;
    height: 210px;
    border-radius: var(--radius-md);
    overflow: hidden;
  }

  &__section {
    margin-bottom: var(--space-8);

    &:last-child {
      margin-bottom: 0;
    }
  }

  &__section-header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    margin-bottom: var(--space-3);
  }

  &__section-title {
    font-size: var(--text-2xl);
    font-weight: var(--font-weight-bold);
    color: var(--color-text-primary);
    margin-bottom: 0;
  }

  &__section-desc {
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
    margin-top: var(--space-1);
  }

  &__mix-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: var(--space-4);
  }

  &__mix-skeleton {
    display: flex;
    flex-direction: column;
    padding: var(--space-4);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xl);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: var(--space-4);
  }

  &__skeleton {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    border-radius: var(--radius-lg);
    overflow: hidden;
  }

  &__skeleton-info {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3) var(--space-3);
  }
}

.skeleton {
  background: linear-gradient(
    90deg,
    var(--color-surface) 25%,
    var(--color-surface-hover) 50%,
    var(--color-surface) 75%
  );
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s infinite;
  border-radius: var(--radius-sm);

  &--thumb {
    width: 100%;
    aspect-ratio: 1;
    border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  }

  &--title {
    height: 14px;
    width: 85%;
  }

  &--artist {
    height: 12px;
    width: 60%;
    opacity: 0.7;
  }
}

@keyframes skeleton-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

@keyframes float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-12px);
  }
}

@media (max-width: 1024px) {
  .home-dashboard {
    padding: var(--space-6) var(--space-4) var(--space-10);

    &__hero {
      grid-template-columns: 1fr;
      text-align: center;
      gap: var(--space-6);
      padding: var(--space-6) var(--space-4);
    }

    &__hero-content {
      align-items: center;
    }

    &__subtitle {
      margin: 0 auto;
    }

    &__hero-visual {
      width: 100%;
      max-width: 320px;
      margin: 0 auto;
    }

    &__mix-grid {
      grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
      gap: var(--space-3);
    }
  }
}
</style>
