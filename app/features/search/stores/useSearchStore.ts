import { MAX_RECENT_SEARCHES } from '../constants/moods';

import type {
  SearchResult,
  CategorizedSearchResults,
  SearchResultType
} from '../types/search.types';

export const useSearchStore = defineStore('search', () => {
  const recentSearches = useLocalStorage<string[]>('recent-searches', []);
  const route = useRoute();
  const query = ref((route.query.q as string) || '');
  const searchType = ref<'all' | SearchResultType>('all');
  const results = ref<SearchResult[]>([]);
  const categorizedResults = ref<CategorizedSearchResults | null>(null);
  const isLoading = ref(query.value.length > 0);
  const error = ref<string | null>(null);

  function setQuery(q: string) {
    query.value = q;
  }

  function rememberSearch(text: string): void {
    const value = text.trim();
    if (!value) return;
    const normalized = value.toLowerCase();
    const others = recentSearches.value.filter((item, index) => {
      const isUnfinished = index === 0 && normalized.startsWith(item.toLowerCase());
      return !isUnfinished && item.toLowerCase() !== normalized;
    });
    recentSearches.value = [value, ...others].slice(0, MAX_RECENT_SEARCHES);
  }

  function clearRecentSearches(): void {
    recentSearches.value = [];
  }

  function setSearchType(type: 'all' | SearchResultType) {
    searchType.value = type;
  }

  function setResults(data: SearchResult[]) {
    results.value = data;
    categorizedResults.value = null;
  }

  function setCategorizedResults(data: CategorizedSearchResults) {
    categorizedResults.value = data;
    results.value = [];
  }

  function setLoading(value: boolean) {
    isLoading.value = value;
  }

  function setError(message: string | null) {
    error.value = message;
  }

  function clearResults() {
    results.value = [];
    categorizedResults.value = null;
    error.value = null;
  }

  return {
    recentSearches,
    rememberSearch,
    clearRecentSearches,
    query,
    searchType,
    results,
    categorizedResults,
    isLoading,
    error,
    setQuery,
    setSearchType,
    setResults,
    setCategorizedResults,
    setLoading,
    setError,
    clearResults
  };
});
