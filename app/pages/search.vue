<script setup lang="ts">
import type { SearchResultType, SearchResult } from '@/features/search/types/search.types';

definePageMeta({
  layout: 'music'
});

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { search, query, results, categorizedResults, searchType, isLoading, error } = useSearch();

useHead({
  title: () =>
    query.value ? t('search.page.titleWithQuery', { query: query.value }) : t('search.page.title')
});

const currentTab = ref<'all' | SearchResultType>(
  (route.query.type as 'all' | SearchResultType) || 'all'
);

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

watch(
  () => route.query.q,
  (newQ) => {
    if (newQ && typeof newQ === 'string' && newQ !== query.value) {
      search(newQ, currentTab.value, true);
    }
  }
);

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
  const q = route.query.q as string;
  if (q && (q !== query.value || isLoading.value)) {
    nextTick(() => {
      search(q, currentTab.value, true);
    });
  }
});

const { playQueue, togglePlay, currentTrack } = usePlayer();

function onPlay(track: SearchResult) {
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
    tracksToQueue = Array.isArray(categorizedResults.value.songs)
      ? categorizedResults.value.songs
      : [];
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
  <div class="search-page">
    <div class="search-page__header">
      <h1 class="search-page__title">
        <span v-if="query">{{ $t('search.page.titleWithQuery', { query }) }}</span>
        <span v-else>{{ $t('search.page.title') }}</span>
      </h1>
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
        <div
          :class="
            searchType === 'song'
              ? 'search-page__list'
              : 'search-page__grid search-page__grid--large'
          ">
          <template v-if="searchType === 'song'">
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

    <div v-else-if="!query" class="search-page__empty">
      <AppIcon name="ph:magnifying-glass" class="search-page__empty-icon" />
      <p>{{ $t('search.page.emptyPrompt') }}</p>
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
          <h2 class="search-page__section-title">{{ $t('search.page.songs') }}</h2>
          <div class="search-page__list">
            <SearchListItem
              v-for="item in categorizedResults.songs"
              :key="item.id"
              :track="item"
              @click="onPlay(item)" />
          </div>
        </div>
      </div>

      <div
        v-if="categorizedResults.artists && categorizedResults.artists.length > 0"
        class="search-page__section">
        <h2 class="search-page__section-title">{{ $t('search.page.artists') }}</h2>
        <div class="search-page__grid">
          <TopResultCard
            v-for="artist in categorizedResults.artists.slice(0, 5)"
            :key="artist.id"
            :result="artist"
            @play="onPlay" />
        </div>
      </div>

      <div
        v-if="categorizedResults.albums && categorizedResults.albums.length > 0"
        class="search-page__section">
        <h2 class="search-page__section-title">{{ $t('search.page.albums') }}</h2>
        <div class="search-page__grid">
          <TopResultCard
            v-for="album in categorizedResults.albums.slice(0, 5)"
            :key="album.id"
            :result="album"
            @play="onPlay" />
        </div>
      </div>

      <div
        v-if="categorizedResults.profiles && categorizedResults.profiles.length > 0"
        class="search-page__section">
        <h2 class="search-page__section-title">{{ $t('search.page.profiles') }}</h2>
        <div class="search-page__grid">
          <TopResultCard
            v-for="profile in categorizedResults.profiles.slice(0, 5)"
            :key="profile.id"
            :result="profile"
            @play="onPlay" />
        </div>
      </div>

      <div
        v-if="
          !categorizedResults.topResult &&
          (!categorizedResults.songs || categorizedResults.songs.length === 0) &&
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
        :class="
          searchType === 'song' ? 'search-page__list' : 'search-page__grid search-page__grid--large'
        ">
        <template v-if="searchType === 'song'">
          <SearchListItem
            v-for="item in results"
            :key="item.id"
            :track="item"
            @click="onPlay(item)" />
        </template>
        <template v-else>
          <TopResultCard v-for="item in results" :key="item.id" :result="item" @play="onPlay" />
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
  padding: var(--space-8);
  min-width: 0;
  overflow-x: hidden;

  &__header {
    margin-bottom: var(--space-6);
  }

  &__title {
    font-size: var(--text-3xl);
    font-weight: var(--font-weight-heading);
    color: var(--color-text-primary);
    letter-spacing: -0.02em;
    margin-bottom: var(--space-6);
  }

  &__section-title {
    font-size: var(--text-xl);
    font-weight: var(--font-weight-bold);
    margin-bottom: var(--space-4);
    color: var(--color-text-primary);
  }

  &__loading-skeleton {
    padding: var(--space-4) 0;
  }

  &__top-section {
    display: grid;
    grid-template-columns: minmax(0, 400px) minmax(0, 1fr);
    gap: var(--space-6);
    margin-bottom: var(--space-10);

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
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: var(--space-4);

    &--large {
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    }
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

@media (max-width: 1024px) {
  .search-page__top-section {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .search-page {
    padding: var(--space-4);

    &__title {
      font-size: var(--text-2xl);
    }
  }
}
</style>
