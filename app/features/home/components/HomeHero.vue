<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { Ref } from 'vue';

import type {
  DailyMix,
  HomeDiscoveryData,
  RecommendedRadio
} from '@/features/home/types/home.types';
import type { MusicTrack } from '@/features/playlists/types/playlists.types';
import type { SearchResult } from '@/features/search/types/search.types';

import HomeMixCard from './HomeMixCard.vue';
import HomeNewReleases from './HomeNewReleases.vue';
import HomeRadioCard from './HomeRadioCard.vue';
import HomeQuickList from './HomeQuickList.vue';
import HomeSectionSlider from './HomeSectionSlider.vue';
import HomeWeeklyRecap from './HomeWeeklyRecap.vue';

const { t } = useI18n({ useScope: 'global' });
const { currentUser } = useAuth();
const themeStore = useThemeStore();

const season = computed(() => (themeStore.activeDecor === 'none' ? null : themeStore.activeDecor));
const isCover = computed(() => themeStore.layoutId === 'cover');
const isStudio = computed(() => themeStore.layoutId === 'studio');
const hasBanner = computed(() => isCover.value && !season.value);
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

const recentTracks = computed<MusicTrack[]>(() =>
  listenAgainTracks.value.slice(0, 5).map((track) => ({
    id: track.id,
    title: track.title,
    artist: track.artist,
    artistId: track.artistId,
    artists: track.artists,
    thumbnailUrl: track.thumbnailUrl,
    durationSeconds: track.durationSeconds || 0
  }))
);

const daypart = ref('day');
const greeting = computed(() => {
  const text = t(`home.dayparts.${daypart.value}`);
  const name = currentUser.value?.name;
  return name ? t('home.greeting', { greeting: text, name }) : text;
});

onMounted(() => {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 10) daypart.value = 'morning';
  else if (hour >= 10 && hour < 18) daypart.value = 'day';
  else daypart.value = 'evening';
});

const pending = computed(() => {
  if (isWalker.value) return topTracksPending.value;
  if (isFootball.value) return wcPending.value;
  if (isChristmas.value) return christmasPending.value;
  return featuredPending.value;
});

const recommendedTrack = computed(() => featuredTracks.value?.[0]);
const bannerImage = computed(() =>
  hasBanner.value && themeStore.accentId === 'neutral'
    ? recommendedTrack.value?.thumbnailUrl
    : undefined
);
const bannerColor = useImageColor(bannerImage);
const bannerStyle = computed(() =>
  bannerColor.value
    ? {
        '--hero-background': bannerColor.value,
        '--hero-foreground': '#ffffff',
        '--hero-button': '#ffffff',
        '--hero-button-foreground': bannerColor.value
      }
    : undefined
);
const otherFeaturedTracks = computed(() =>
  hasBanner.value ? featuredTracks.value?.slice(1) : featuredTracks.value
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

function onPlayRecent(track: MusicTrack): void {
  const source = listenAgainTracks.value.find((item) => item.id === track.id);
  if (source) onPlayFromList(source, listenAgainTracks.value);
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
    <header class="home-dashboard__top" :class="{ 'home-dashboard__top--mobile': hasBanner }">
      <h1 class="home-dashboard__greeting">{{ greeting }}</h1>
    </header>

    <ClientOnly>
      <HomeWeeklyRecap class="home-dashboard__section" />
    </ClientOnly>

    <section v-if="season" class="home-dashboard__hero" :class="`home-dashboard__hero--${season}`">
      <div class="home-dashboard__hero-content">
        <h2 class="home-dashboard__title">{{ $t(`home.${season}Title`) }}</h2>
        <p class="home-dashboard__subtitle">{{ $t(`home.${season}Subtitle`) }}</p>
        <button
          type="button"
          class="home-dashboard__cta"
          :disabled="!featuredTracks?.length"
          @click="onPlaySeason">
          <AppIcon name="ph:play-fill" />
          {{ $t('home.playSeason') }}
        </button>
      </div>
      <HomeSeasonArt :decor="season" class="home-dashboard__season-art" />
    </section>

    <ClientOnly v-else-if="hasBanner">
      <section v-if="recommendedTrack" class="home-dashboard__banner" :style="bannerStyle">
        <div class="home-dashboard__banner-text">
          <p>{{ $t('home.featuredForYou') }}</p>
          <h2 class="home-dashboard__banner-title">{{ recommendedTrack.title }}</h2>
          <p class="home-dashboard__banner-artist">
            <AppTrackArtists :track="recommendedTrack" />
          </p>
          <button
            type="button"
            class="home-dashboard__cta"
            @click="onPlayFromList(recommendedTrack)">
            <AppIcon name="ph:play-fill" />
            {{ $t('home.play') }}
          </button>
        </div>
        <img
          v-skeleton
          :src="resizeImageUrl(recommendedTrack.thumbnailUrl, IMAGE_SIZE.card)"
          alt=""
          class="home-dashboard__banner-image" />
      </section>
      <div v-else-if="pending" class="home-dashboard__banner-skeleton skeleton" />
      <template #fallback>
        <div class="home-dashboard__banner-skeleton skeleton" />
      </template>
    </ClientOnly>

    <HomeQuickList v-if="isStudio" />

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

    <ClientOnly>
      <HomeNewReleases class="home-dashboard__section" />
    </ClientOnly>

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

    <ClientOnly>
      <section v-if="isStudio && recentTracks.length > 0" class="home-dashboard__section">
        <h2 class="home-dashboard__section-title">{{ $t('home.recentlyPlayed') }}</h2>
        <AppTrackList
          class="home-dashboard__recent"
          :tracks="recentTracks"
          show-thumbnails
          @play="onPlayRecent" />
      </section>
    </ClientOnly>
  </div>
</template>

<style lang="scss" scoped>
.home-dashboard {
  padding: var(--page-padding);

  &__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    margin-bottom: var(--space-6);

    &--mobile {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: 0;
      overflow: hidden;
      clip-path: inset(50%);
    }
  }

  &__greeting {
    font-family: var(--font-greeting);
    font-size: var(--text-page);
    line-height: var(--leading-greeting);
  }

  &__hero {
    display: grid;
    grid-template-columns: minmax(min-content, 1fr) minmax(0, min(460px, 46%));
    min-height: 200px;
    margin-bottom: var(--space-8);
    overflow: hidden;
    border-radius: var(--radius-xl);
    background: var(--hero-background);
    color: var(--hero-foreground);

    --hero-foreground: #ffffff;
    --hero-button: #ffffff;
    --hero-button-foreground: #111111;

    &--christmas {
      background: #12392c;
    }

    &--football {
      background: #1a6b41;
    }

    &--walker {
      --hero-foreground: #0a0a0a;
      --hero-button: #0a0a0a;
      --hero-button-foreground: #ffde00;

      background: #ffde00;
    }
  }

  &__season-art {
    align-self: stretch;
    height: 100%;
  }

  &__hero-content {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: var(--space-2);
    padding: var(--space-6) var(--space-8);
  }

  &__title {
    font-size: clamp(1.625rem, 2.6vw, 2.25rem);
    line-height: 1.1;
    color: inherit;
  }

  &__subtitle {
    color: inherit;
  }

  &__banner {
    --banner-image-width: min(240px, 36cqi);

    position: relative;
    display: flex;
    min-height: 240px;
    margin-bottom: var(--space-8);
    overflow: hidden;
    border-radius: var(--radius-xl);
    background: var(--hero-background);
    color: var(--hero-foreground);
  }

  &__banner-text {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: var(--space-2);
    min-width: 0;
    margin-right: var(--banner-image-width);
    padding: var(--space-6) var(--space-8);
  }

  &__banner-title {
    display: -webkit-box;
    max-width: 100%;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    color: inherit;
    font-size: clamp(1.75rem, 4cqi, 2.75rem);
    line-height: 1.2;
    overflow-wrap: anywhere;
  }

  &__banner-artist {
    --color-primary: var(--hero-foreground);
    --color-text-primary: var(--hero-foreground);
  }

  &__banner-image {
    position: absolute;
    inset: 0 0 0 auto;
    width: var(--banner-image-width);
    height: 100%;
    object-fit: cover;
  }

  &__banner-skeleton {
    height: 240px;
    margin-bottom: var(--space-8);
    border-radius: var(--radius-xl);
  }

  &__recent {
    margin: 0 calc(var(--space-3) * -1);
  }

  &__cta {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    height: 46px;
    margin-top: var(--space-2);
    padding: 0 var(--space-6);
    border: 0;
    border-radius: var(--radius-control);
    background: var(--hero-button);
    color: var(--hero-button-foreground);
    font: inherit;
    font-weight: var(--font-weight-semibold);
    cursor: pointer;

    &:hover:not(:disabled) {
      opacity: 0.88;
    }

    &:disabled {
      cursor: not-allowed;
    }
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
    font-size: var(--text-section);
    font-weight: var(--font-weight-heading);
    color: var(--color-text-primary);
    margin-bottom: 0;
  }

  &__mix-skeleton {
    display: flex;
    flex-direction: column;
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

@container page (max-width: 900px) {
  .home-dashboard {
    &__banner-text {
      padding: var(--space-6);
    }
  }
}

@container page (max-width: 560px) {
  .home-dashboard {
    &__hero {
      grid-template-columns: minmax(0, 1fr);
    }

    &__season-art {
      order: -1;
      height: auto;
      aspect-ratio: 460 / 196;
    }

    &__hero-content {
      padding: var(--space-5);
    }
  }
}

@container page (max-width: 420px) {
  .home-dashboard {
    &__banner {
      flex-direction: column-reverse;
    }

    &__banner-text {
      margin-right: 0;
    }

    &__banner-image {
      position: static;
      width: 100%;
      height: auto;
      aspect-ratio: 16 / 10;
    }
  }
}

@media (max-width: 768px) {
  .home-dashboard {
    &__top,
    &__top--mobile {
      position: static;
      width: auto;
      height: auto;
      overflow: visible;
      clip-path: none;
      margin-bottom: var(--space-5);
    }

    &__banner {
      border-radius: 1.5rem;
    }

    &__banner-text {
      padding: var(--space-5);
    }
  }
}
</style>
