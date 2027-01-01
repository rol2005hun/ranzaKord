<script setup lang="ts">
import { SEARCH_MOODS } from '@/features/search/constants/moods';

import type { SearchResultType, SearchResult } from '@/features/search/types/search.types';

definePageMeta({
  layout: 'music'
});

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { search, query, results, categorizedResults, searchType, isLoading, error } = useSearch();
const searchStore = useSearchStore();
const routeQuery = computed(() => (typeof route.query.q === 'string' ? route.query.q : ''));

useHead({
  title: () =>
    query.value ? t('search.page.titleWithQuery', { query: query.value }) : t('search.page.title')
});

const DEFAULT_COLUMNS = 5;
const WIDE_COLUMNS = 6;
const MIN_CARDS = 4;

const rootRef = ref<HTMLElement | null>(null);
const columns = ref(DEFAULT_COLUMNS);
const cardLimit = computed(() =>
  Math.max(MIN_CARDS, columns.value >= WIDE_COLUMNS ? columns.value : columns.value * 2)
);

function updateColumns(): void {
  const grid = rootRef.value?.querySelector('.search-page__section .search-page__grid');
  if (grid) columns.value = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
}

useResizeObserver(rootRef, updateColumns);
watch(categorizedResults, updateColumns, { flush: 'post' });

const currentTab = ref<'all' | SearchResultType>(
  (route.query.type as 'all' | SearchResultType) || 'all'
);

const isTrackList = computed(() => searchType.value === 'song' || searchType.value === 'video');

const { start: scheduleRemember, isPending: isRememberPending } = useTimeoutFn(
  () => searchStore.rememberSearch(query.value),
  2000,
  { immediate: false }
);

onBeforeUnmount(() => {
  if (isRememberPending.value) searchStore.rememberSearch(query.value);
});

function runSearch(text: string): void {
  search(text, currentTab.value, true);
  router.replace({ query: { ...route.query, q: text } });
}

function runRecentSearch(text: string): void {
  runSearch(text);
  searchStore.rememberSearch(text);
}

watch(currentTab, (newTab) => {
  router.replace({
    query: {
      ...route.query,
      type: newTab === 'all' ? undefined : newTab
    }
  });

  if (query.value) {
    search(query.value, newTab, true);
  }
});

watch(routeQuery, (text) => {
  if (text === query.value) return;
  search(text, currentTab.value);
  scheduleRemember();
});

watch(
  () => route.query.type,
  (newType) => {
    const validTypes = [
      'all',
      'song',
      'artist',
      'album',
      'video',
      'playlist',
      'podcast',
      'profile'
    ];
    const typeToSet =
      (newType as string) && validTypes.includes(newType as string)
        ? (newType as 'all' | SearchResultType)
        : 'all';

    if (currentTab.value !== typeToSet) {
      currentTab.value = typeToSet;
    }
  }
);

onMounted(() => {
  const q = routeQuery.value;
  if (!q && query.value) {
    search('', currentTab.value, true);
  } else if (q && (q !== query.value || isLoading.value)) {
    nextTick(() => {
      search(q, currentTab.value, true);
    });
  }
});

const { playQueue, togglePlay, currentTrack } = usePlayer();

function onPlay(track: SearchResult) {
  searchStore.rememberSearch(query.value);
  if (track.type === 'profile') {
    router.push(`/user/${track.id}`);
    return;
  }

  if (currentTrack.value?.videoId === track.id) {
    togglePlay();
    return;
  }

  let tracksToQueue: SearchResult[] = [];
  if (currentTab.value === 'all' && categorizedResults.value) {
    const { songs, videos } = categorizedResults.value;
    tracksToQueue = (track.type === 'video' ? videos : songs) ?? [];
  } else if (currentTab.value === 'video' || currentTab.value === 'song') {
    tracksToQueue = Array.isArray(results.value) ? results.value : [];
  }

  if (!Array.isArray(tracksToQueue) || tracksToQueue.length === 0) {
    tracksToQueue = [track];
  }

  const mappedQueue = tracksToQueue.map((r) => ({
    videoId: r.id,
    title: r.title,
    artist: r.artist,
    artists: r.artists,
    artistId: r.artistId,
    thumbnailUrl: r.thumbnailUrl,
    durationSeconds: r.durationSeconds || 0
  }));

  let startIndex = mappedQueue.findIndex((t) => t.videoId === track.id);

  if (startIndex === -1) {
    mappedQueue.unshift({
      videoId: track.id,
      title: track.title,
      artist: track.artist,
      artists: track.artists,
      artistId: track.artistId,
      thumbnailUrl: track.thumbnailUrl,
      durationSeconds: track.durationSeconds || 0
    });
    startIndex = 0;
  }

  playQueue(mappedQueue, startIndex);
}
</script>

<template>
  <div ref="rootRef" class="search-page">
    <div class="search-page__header">
      <h1 class="search-page__title">{{ $t('search.page.title') }}</h1>
      <SearchCategoryTabs v-if="query" v-model="currentTab" />
    </div>

    <div v-if="isLoading" class="search-page__loading-skeleton">
      <div v-if="searchType === 'all'" class="search-page__categorized">
        <div class="search-page__top-section">
          <div class="search-page__top-result-col">
            <AppSkeleton height="32px" width="150px" style="margin-bottom: var(--space-4)" />
            <AppSkeleton height="124px" border-radius="var(--radius-xl)" />
          </div>
          <div class="search-page__songs-col">
            <AppSkeleton height="32px" width="100px" style="margin-bottom: var(--space-4)" />
            <div class="search-page__list">
              <div
                v-for="i in 4"
                :key="i"
                style="
                  display: flex;
                  gap: var(--space-4);
                  align-items: center;
                  padding: var(--space-2) 0;
                ">
                <AppSkeleton width="48px" height="48px" border-radius="var(--radius-md)" />
                <div style="display: flex; flex-direction: column; gap: var(--space-2); flex: 1">
                  <AppSkeleton height="16px" width="60%" />
                  <AppSkeleton height="12px" width="40%" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div v-else class="search-page__results">
        <div :class="isTrackList ? 'search-page__list' : 'search-page__grid'">
          <template v-if="isTrackList">
            <div
              v-for="i in 8"
              :key="i"
              style="
                display: flex;
                gap: var(--space-4);
                align-items: center;
                padding: var(--space-2) 0;
              ">
              <AppSkeleton width="48px" height="48px" border-radius="var(--radius-md)" />
              <div style="display: flex; flex-direction: column; gap: var(--space-2); flex: 1">
                <AppSkeleton height="16px" width="40%" />
                <AppSkeleton height="12px" width="30%" />
              </div>
            </div>
          </template>
          <template v-else>
            <AppSkeleton v-for="i in 8" :key="i" height="124px" border-radius="var(--radius-xl)" />
          </template>
        </div>
      </div>
    </div>

    <div v-else-if="!query" class="search-page__browse">
      <section v-if="searchStore.recentSearches.length > 0">
        <div class="search-page__section-head">
          <h2 class="search-page__section-title">{{ $t('search.recentSearches') }}</h2>
          <button
            type="button"
            class="search-page__clear"
            @click="searchStore.clearRecentSearches()">
            {{ $t('search.page.clearRecent') }}
          </button>
        </div>
        <div class="search-page__chips">
          <button
            v-for="item in searchStore.recentSearches"
            :key="item"
            type="button"
            class="search-page__chip"
            @click="runRecentSearch(item)">
            {{ item }}
          </button>
        </div>
      </section>

      <section>
        <h2 class="search-page__section-title">{{ $t('search.page.moodsTitle') }}</h2>
        <div class="search-page__moods">
          <button
            v-for="mood in SEARCH_MOODS"
            :key="mood.id"
            type="button"
            class="search-page__mood"
            :style="{ backgroundColor: mood.color }"
            @click="runSearch($t(`search.moods.${mood.id}.query`))">
            {{ $t(`search.moods.${mood.id}.name`) }}
            <img :src="`/moods/${mood.id}.svg`" alt="" class="search-page__mood-art" />
          </button>
        </div>
      </section>
    </div>

    <div v-else-if="error" class="search-page__empty">
      <AppIcon name="ph:warning-circle" class="search-page__empty-icon text-error" />
      <p>{{ error }}</p>
    </div>

    <div v-else-if="searchType === 'all' && categorizedResults" class="search-page__categorized">
      <div class="search-page__top-section">
        <div v-if="categorizedResults.topResult" class="search-page__top-result-col">
          <h2 class="search-page__section-title">{{ $t('search.page.topResult') }}</h2>
          <TopResultCard :result="categorizedResults.topResult" @play="onPlay" />
        </div>

        <div
          v-if="categorizedResults.songs && categorizedResults.songs.length > 0"
          class="search-page__songs-col">
          <div class="search-page__section-head">
            <h2 class="search-page__section-title">{{ $t('search.page.songs') }}</h2>
            <button type="button" class="search-page__clear" @click="currentTab = 'song'">
              {{ $t('search.page.showAll') }}
            </button>
          </div>
          <div class="search-page__list search-page__list--columns">
            <SearchListItem
              v-for="item in categorizedResults.songs"
              :key="item.id"
              :track="item"
              @click="onPlay(item)" />
          </div>
        </div>

        <div v-if="categorizedResults.videos?.length" class="search-page__songs-col">
          <div class="search-page__section-head">
            <h2 class="search-page__section-title">{{ $t('search.page.videos') }}</h2>
            <button type="button" class="search-page__clear" @click="currentTab = 'video'">
              {{ $t('search.page.showAll') }}
            </button>
          </div>
          <div class="search-page__list search-page__list--columns">
            <SearchListItem
              v-for="item in categorizedResults.videos"
              :key="item.id"
              :track="item"
              @click="onPlay(item)" />
          </div>
        </div>
      </div>

      <div
        v-if="categorizedResults.artists && categorizedResults.artists.length > 0"
        class="search-page__section">
        <div class="search-page__section-head">
          <h2 class="search-page__section-title">{{ $t('search.page.artists') }}</h2>
          <button type="button" class="search-page__clear" @click="currentTab = 'artist'">
            {{ $t('search.page.showAll') }}
          </button>
        </div>
        <div class="search-page__grid">
          <TopResultCard
            v-for="artist in categorizedResults.artists.slice(0, cardLimit)"
            :key="artist.id"
            :result="artist"
            variant="cover"
            @play="onPlay" />
        </div>
      </div>

      <div
        v-if="categorizedResults.albums && categorizedResults.albums.length > 0"
        class="search-page__section">
        <div class="search-page__section-head">
          <h2 class="search-page__section-title">{{ $t('search.page.albums') }}</h2>
          <button type="button" class="search-page__clear" @click="currentTab = 'album'">
            {{ $t('search.page.showAll') }}
          </button>
        </div>
        <div class="search-page__grid">
          <TopResultCard
            v-for="album in categorizedResults.albums.slice(0, cardLimit)"
            :key="album.id"
            :result="album"
            variant="cover"
            @play="onPlay" />
        </div>
      </div>

      <div v-if="categorizedResults.channels?.length" class="search-page__section">
        <h2 class="search-page__section-title">{{ $t('search.page.channels') }}</h2>
        <div class="search-page__grid">
          <TopResultCard
            v-for="channel in categorizedResults.channels.slice(0, cardLimit)"
            :key="channel.id"
            :result="channel"
            variant="cover"
            @play="onPlay" />
        </div>
      </div>

      <div
        v-if="categorizedResults.profiles && categorizedResults.profiles.length > 0"
        class="search-page__section">
        <h2 class="search-page__section-title">{{ $t('search.page.profiles') }}</h2>
        <div class="search-page__grid">
          <TopResultCard
            v-for="profile in categorizedResults.profiles.slice(0, cardLimit)"
            :key="profile.id"
            :result="profile"
            variant="cover"
            @play="onPlay" />
        </div>
      </div>

      <div
        v-if="
          !categorizedResults.topResult &&
          (!categorizedResults.songs || categorizedResults.songs.length === 0) &&
          !categorizedResults.videos?.length &&
          !categorizedResults.channels?.length &&
          (!categorizedResults.artists || categorizedResults.artists.length === 0) &&
          (!categorizedResults.albums || categorizedResults.albums.length === 0) &&
          (!categorizedResults.profiles || categorizedResults.profiles.length === 0)
        "
        class="search-page__empty">
        <p>{{ $t('search.page.noResultsQuery', { query }) }}</p>
      </div>
    </div>

    <div v-else-if="searchType !== 'all'" class="search-page__results">
      <div
        v-if="results.length > 0"
        :class="isTrackList ? 'search-page__list' : 'search-page__grid'">
        <template v-if="isTrackList">
          <SearchListItem
            v-for="item in results"
            :key="item.id"
            :track="item"
            @click="onPlay(item)" />
        </template>
        <template v-else>
          <TopResultCard
            v-for="item in results"
            :key="item.id"
            :result="item"
            variant="cover"
            @play="onPlay" />
        </template>
      </div>
      <div v-else class="search-page__empty">
        <p>{{ $t('search.page.noResultsCategory', { query }) }}</p>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.search-page {
  padding: var(--page-padding);
  min-width: 0;
  overflow-x: hidden;

  &__header {
    margin-bottom: var(--space-6);
  }

  &__title {
    font-size: var(--text-page);
    line-height: 1.1;
    font-weight: var(--font-weight-heading);
    color: var(--color-text-primary);
    letter-spacing: var(--heading-spacing);
    margin-bottom: var(--space-5);
  }

  &__browse {
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
  }

  &__section-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-4);
  }

  &__clear {
    min-height: 32px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--color-text-secondary);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;

    &:hover {
      color: var(--color-text-primary);
    }
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  &__chip {
    min-height: 44px;
    padding: 0 var(--space-5);
    border: 0;
    border-radius: var(--radius-control);
    background: var(--card-surface, var(--color-surface));
    color: var(--color-text-primary);
    font: inherit;
    font-weight: var(--font-weight-medium);
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover);
    }
  }

  &__moods {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-4);
  }

  &__mood {
    position: relative;
    display: flex;
    align-items: flex-start;
    height: 132px;
    overflow: hidden;
    padding: var(--space-4);
    border: 0;
    border-radius: var(--radius-md);
    color: #ffffff;
    font: inherit;
    font-size: var(--text-lg);
    font-weight: var(--font-weight-semibold);
    text-align: left;
    cursor: pointer;
  }

  &__mood-art {
    position: absolute;
    right: -14px;
    bottom: -14px;
    width: 84px;
    height: 84px;
    border-radius: var(--radius-md);
    transform: rotate(14deg);
  }

  &__section-title {
    font-size: var(--text-section);
    font-weight: var(--font-weight-heading);
    margin-bottom: var(--space-4);
    color: var(--color-text-primary);
  }

  &__loading-skeleton {
    padding: var(--space-4) 0;
  }

  &__top-section {
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
    margin-bottom: var(--space-8);

    > * {
      min-width: 0;
    }
  }

  &__section {
    margin-bottom: var(--space-10);
    min-width: 0;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;

    > * {
      min-width: 0;
    }
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: var(--space-6) var(--card-gap);
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: var(--space-16) 0;
    text-align: center;
    color: var(--color-text-secondary);
    font-size: var(--text-lg);

    &-icon {
      font-size: 4rem;
      margin-bottom: var(--space-4);
      opacity: 0.5;
    }
  }
}

.text-error {
  color: hsl(0, 84%, 60%) !important;
  opacity: 1 !important;
}

@container page (min-width: 1100px) {
  .search-page__list--columns {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: var(--space-6);
  }
}

@container page (max-width: 700px) {
  .search-page {
    &__moods,
    &__grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
}
</style>
