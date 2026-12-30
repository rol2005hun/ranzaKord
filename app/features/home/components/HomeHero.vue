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

const season = computed(() => (themeStore.activeDecor === 'none' ? null : themeStore.activeDecor));
const isWalker = computed(() => season.value === 'walker');
const isFootball = computed(() => season.value === 'football');
const isChristmas = computed(() => season.value === 'christmas');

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
  [isWalker, isFootball, isChristmas],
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
  else if (isFootball.value) tracks = wcTracks.value ?? null;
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
  if (isFootball.value) return wcPending.value;
  if (isChristmas.value) return christmasPending.value;
  return featuredPending.value;
});

const recommendedTrack = computed(() => featuredTracks.value?.[0]);
const otherFeaturedTracks = computed(() =>
  season.value ? featuredTracks.value : featuredTracks.value?.slice(1)
);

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

function onPlaySeason() {
  const [firstTrack] = featuredTracks.value ?? [];
  if (firstTrack) onPlayFromList(firstTrack, featuredTracks.value ?? undefined);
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
      :class="season ? `home-dashboard__hero--season home-dashboard__hero--${season}` : ''">
      <div class="home-dashboard__hero-content">
        <i18n-t keypath="home.greeting" tag="p" class="home-dashboard__greeting" scope="global">
          <template #name>
            <span class="home-dashboard__greeting-name">
              {{ currentUser?.name ?? $t('home.guest') }}
            </span>
          </template>
        </i18n-t>
        <h1 class="home-dashboard__title">
          {{ season ? $t(`home.${season}Title`) : $t('home.title') }}
        </h1>
        <p class="home-dashboard__subtitle">
          {{ season ? $t(`home.${season}Subtitle`) : $t('home.subtitle') }}
        </p>
        <button
          v-if="season"
          type="button"
          class="home-dashboard__cta"
          :disabled="!featuredTracks?.length"
          @click="onPlaySeason">
          <AppIcon name="ph:play-fill" />
          {{ $t('home.playSeason') }}
        </button>
      </div>
      <HomeSeasonArt v-if="season" :decor="season" class="home-dashboard__season-art" />
      <div v-else class="home-dashboard__hero-visual">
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
              {{ season ? $t(`home.${season}Featured`) : $t('home.featured') }}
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
                {{ season ? $t(`home.${season}Featured`) : $t('home.featured') }}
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
    padding: var(--hero-padding);
    border-radius: var(--radius-xl);
    background: var(--hero-background);
    color: var(--hero-foreground);
    overflow: hidden;
    margin-bottom: var(--space-10);

    &--season {
      --hero-foreground: #ffffff;
      --hero-muted: #ffffff;
      --hero-button: #ffffff;
      --hero-button-foreground: #111111;

      grid-template-columns: minmax(0, 1fr) minmax(0, 460px);
      min-height: 240px;
      padding: 0 0 0 var(--space-8);
    }

    &--christmas {
      background: #12392c;
    }

    &--football {
      background: #1a6b41;
    }

    &--walker {
      --hero-foreground: #0a0a0a;
      --hero-muted: #0a0a0a;
      --hero-button: #0a0a0a;
      --hero-button-foreground: #ffde00;

      background: #ffde00;
    }
  }

  &__season-art {
    align-self: stretch;
    height: 100%;
  }

  &__hero--season &__hero-content {
    padding: var(--space-6) 0;
  }

  &__hero-content {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }

  &__greeting {
    font-family: var(--font-greeting);
    font-size: var(--text-lg);
    color: var(--hero-muted);
  }

  &__title {
    font-size: clamp(2rem, 3.4vw, 3rem);
    font-weight: var(--font-weight-heading);
    color: var(--hero-foreground);
    line-height: 1.08;
  }

  &__subtitle {
    font-size: var(--text-lg);
    color: var(--hero-muted);
    max-width: 400px;
  }

  &__cta {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-6);
    background: var(--hero-button);
    color: var(--hero-button-foreground);
    border: 0;
    border-radius: var(--radius-control);
    cursor: pointer;
    font-weight: var(--font-weight-semibold);
    font-size: var(--text-base);
    width: fit-content;

    &:hover:not(:disabled) {
      opacity: 0.88;
    }

    &:disabled {
      cursor: not-allowed;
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
    text-align: left;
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
    font-size: var(--text-xl);
    font-weight: var(--font-weight-heading);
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
    padding: var(--space-3) 0;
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
    border-radius: var(--radius-md);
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

      &--season {
        gap: 0;
        padding: 0;
      }
    }

    &__season-art {
      height: 170px;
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
