import { onScopeDispose } from 'vue';

import type {
  CategorizedSearchResults,
  SearchResult,
  SearchResultType
} from '@/features/search/types/search.types';

const searchCache = new Map<string, CategorizedSearchResults | SearchResult[]>();
const MAX_CACHE_SIZE = 20;
let activeSearchGeneration = 0;

export function clearSearchCache(): void {
  searchCache.clear();
}

export function useSearch() {
  const store = useSearchStore();

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  onScopeDispose(() => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  });

  async function search(
    q: string,
    type: 'all' | SearchResultType = 'all',
    immediate = false
  ): Promise<void> {
    const requestGeneration = ++activeSearchGeneration;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }

    store.setQuery(q);
    store.setSearchType(type);
    store.clearResults();

    if (!q.trim()) {
      store.setLoading(false);
      return;
    }

    store.setLoading(true);

    const performSearch = async (): Promise<void> => {
      if (requestGeneration !== activeSearchGeneration) return;
      store.setError(null);

      const authStore = useAuthStore();
      if (authStore.currentUser?.isDemo) {
        const { DEMO_TRACKS } = await import('@/features/core/utils/demoData');
        if (requestGeneration !== activeSearchGeneration) return;
        const lowerQ = q.toLowerCase();
        const filtered = DEMO_TRACKS.filter(
          (t) => t.title.toLowerCase().includes(lowerQ) || t.artist.toLowerCase().includes(lowerQ)
        );

        const searchResults: SearchResult[] = filtered.map((t) => ({
          id: t.videoId,
          type: 'song',
          title: t.title,
          artist: t.artist,
          artists: t.artists,
          thumbnailUrl: t.thumbnailUrl,
          durationSeconds: t.durationSeconds
        }));

        if (type === 'all') {
          store.setCategorizedResults({
            songs: searchResults,
            albums: [],
            artists: [],
            profiles: []
          });
        } else {
          store.setResults(searchResults);
        }
        store.setLoading(false);
        return;
      }

      try {
        const path =
          type === 'all'
            ? `/api/search?q=${encodeURIComponent(q.trim())}&full=1&_v=2`
            : `/api/search?q=${encodeURIComponent(q.trim())}&type=${type}&full=1&_v=2`;
        const fetchUrl = useApiUrl(path);

        if (searchCache.has(fetchUrl)) {
          const cachedData = searchCache.get(fetchUrl);
          if (cachedData !== undefined) {
            searchCache.delete(fetchUrl);
            searchCache.set(fetchUrl, cachedData);
          }
          if (type === 'all') {
            store.setCategorizedResults(cachedData as CategorizedSearchResults);
          } else {
            store.setResults(cachedData as SearchResult[]);
          }
          return;
        }

        const data = await $fetch<CategorizedSearchResults | SearchResult[]>(fetchUrl);
        if (requestGeneration !== activeSearchGeneration) return;

        if (typeof data !== 'object' || data === null) {
          store.setError('Search failed. Please try again.');
          return;
        }

        if (type === 'all') {
          const cat = data as CategorizedSearchResults;
          if (!cat || !Array.isArray(cat.songs)) {
            store.setError('Search failed. Please try again.');
            return;
          }
          if (searchCache.size >= MAX_CACHE_SIZE) {
            const firstKey = searchCache.keys().next().value;
            if (firstKey) searchCache.delete(firstKey);
          }
          searchCache.set(fetchUrl, cat);
          store.setCategorizedResults(cat);
        } else {
          const arr = Array.isArray(data) ? data : [];
          if (searchCache.size >= MAX_CACHE_SIZE) {
            const firstKey = searchCache.keys().next().value;
            if (firstKey) searchCache.delete(firstKey);
          }
          searchCache.set(fetchUrl, arr);
          store.setResults(arr);
        }
      } catch {
        if (requestGeneration === activeSearchGeneration) {
          store.setError('Search failed. Please try again.');
        }
      } finally {
        if (requestGeneration === activeSearchGeneration) {
          store.setLoading(false);
        }
      }
    };

    if (immediate) {
      await performSearch();
    } else {
      debounceTimer = setTimeout(() => {
        void performSearch();
      }, 350);
    }
  }

  function clear(): void {
    activeSearchGeneration++;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    store.setLoading(false);
    store.clearResults();
    store.setQuery('');
  }

  return {
    query: computed(() => store.query),
    searchType: computed(() => store.searchType),
    results: computed(() => store.results),
    categorizedResults: computed(() => store.categorizedResults),
    isLoading: computed(() => store.isLoading),
    error: computed(() => store.error),
    search,
    clear
  };
}
