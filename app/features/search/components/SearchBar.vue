<script setup lang="ts">
import { isPlayable } from '@/features/search/utils/playable';

import type { CategorizedSearchResults, SearchResult } from '@/features/search/types/search.types';
import type { SearchInputExpose } from '@/types';

interface Props {
  disabled?: boolean;
}

withDefaults(defineProps<Props>(), {
  disabled: false
});

const route = useRoute();
const router = useRouter();
const searchStore = useSearchStore();

const localQuery = ref((route.query.q as string) || '');
const isDropdownOpen = ref(false);
const isLoading = ref(false);
const dropdownItems = ref<SearchResult[]>([]);
const searchInputRef = ref<SearchInputExpose | null>(null);

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let blurTimer: ReturnType<typeof setTimeout> | null = null;
let dropdownRequestId = 0;

onBeforeUnmount(() => {
  dropdownRequestId++;
  if (debounceTimer) clearTimeout(debounceTimer);
  if (blurTimer) clearTimeout(blurTimer);
});

const isFocused = ref(false);
const isSearchPage = computed(() => route.path === '/search');

watch(
  () => route.query.q,
  (newQuery) => {
    if (!isFocused.value) localQuery.value = typeof newQuery === 'string' ? newQuery : '';
  }
);

function syncSearchPage(text: string): void {
  void router.replace({ path: '/search', query: { ...route.query, q: text.trim() || undefined } });
}

function onQueryUpdate(text: string): void {
  localQuery.value = text;
  const requestId = ++dropdownRequestId;

  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }

  if (isSearchPage.value) {
    isDropdownOpen.value = false;
    syncSearchPage(text);
    return;
  }

  if (text.trim().length === 0) {
    isDropdownOpen.value = false;
    isLoading.value = false;
    dropdownItems.value = [];
    return;
  }

  isDropdownOpen.value = true;
  isLoading.value = true;

  debounceTimer = setTimeout(async () => {
    try {
      const data = await $fetch<CategorizedSearchResults>(
        useApiUrl(`/api/search?q=${encodeURIComponent(text.trim())}`)
      );
      if (requestId !== dropdownRequestId) return;

      const items: SearchResult[] = [];
      const seenIds = new Set<string>();

      if (data && typeof data === 'object') {
        if (data.topResult) {
          items.push(data.topResult);
          seenIds.add(data.topResult.id);
        }

        for (const item of [...(data.songs ?? []), ...(data.videos ?? [])]) {
          if (isPlayable(item) && !seenIds.has(item.id)) {
            items.push(item);
            seenIds.add(item.id);
          }
        }
      }

      dropdownItems.value = items.slice(0, 5);
    } catch {
      if (requestId === dropdownRequestId) {
        dropdownItems.value = [];
      }
    } finally {
      if (requestId === dropdownRequestId) {
        isLoading.value = false;
      }
    }
  }, 350);
}

function onFocus(): void {
  isFocused.value = true;
  if (blurTimer) {
    clearTimeout(blurTimer);
    blurTimer = null;
  }
  if (!isSearchPage.value && dropdownItems.value.length > 0 && localQuery.value.trim()) {
    isDropdownOpen.value = true;
  }
}

function onBlur(): void {
  isFocused.value = false;
  if (blurTimer) clearTimeout(blurTimer);
  blurTimer = setTimeout(() => {
    isDropdownOpen.value = false;
    blurTimer = null;
  }, 200);
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Enter') {
    const text = localQuery.value.trim();
    if (text) {
      searchStore.rememberSearch(text);
      dropdownRequestId++;
      if (debounceTimer) clearTimeout(debounceTimer);
      isDropdownOpen.value = false;
      searchInputRef.value?.blur();
      if (!isSearchPage.value) void router.push({ path: '/search', query: { q: text } });
    }
  } else if (event.key === 'Escape') {
    isDropdownOpen.value = false;
    searchInputRef.value?.blur();
  }
}

function onResultClick(): void {
  searchStore.rememberSearch(localQuery.value);
  isDropdownOpen.value = false;
}

function onClear(): void {
  dropdownRequestId++;
  if (debounceTimer) clearTimeout(debounceTimer);
  localQuery.value = '';
  isLoading.value = false;
  isDropdownOpen.value = false;
  dropdownItems.value = [];
}
</script>

<template>
  <AppSearchInput
    id="search-input"
    ref="searchInputRef"
    class="search-bar"
    :model-value="localQuery"
    :disabled="disabled"
    :placeholder="disabled ? $t('core.offline.disabled') : $t('search.page.placeholder')"
    :aria-label="disabled ? $t('core.offline.disabled') : $t('search.page.placeholder')"
    @update:model-value="onQueryUpdate"
    @focus="onFocus"
    @blur="onBlur"
    @keydown="onKeyDown"
    @clear="onClear">
    <div v-if="isDropdownOpen && localQuery" class="search-bar__dropdown" @mousedown.prevent>
      <div v-if="isLoading" class="search-bar__dropdown-list">
        <div
          v-for="i in 5"
          :key="i"
          style="
            display: flex;
            gap: var(--space-3);
            align-items: center;
            padding: var(--space-2) var(--space-3);
          ">
          <AppSkeleton width="40px" height="40px" border-radius="var(--radius-sm)" />
          <div style="display: flex; flex-direction: column; gap: var(--space-1); flex: 1">
            <AppSkeleton height="14px" width="70%" />
            <AppSkeleton height="10px" width="40%" />
          </div>
        </div>
      </div>

      <div v-else-if="dropdownItems.length === 0" class="search-bar__dropdown-empty">
        {{ $t('search.noResults', { query: localQuery }) }}
      </div>

      <div v-else class="search-bar__dropdown-list">
        <SearchListItem
          v-for="track in dropdownItems"
          :key="track.id"
          :track="track"
          @click="onResultClick" />
      </div>
    </div>
  </AppSearchInput>
</template>

<style scoped lang="scss">
.search-bar {
  max-width: 560px;

  &__dropdown {
    position: absolute;
    top: calc(100% + var(--space-2));
    left: 0;
    right: 0;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-xl);
    max-height: 400px;
    overflow-y: auto;
    z-index: 100;
    display: flex;
    flex-direction: column;
    animation: slideDown 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  }

  &__dropdown-loading,
  &__dropdown-empty {
    padding: var(--space-6);
    display: flex;
    justify-content: center;
    align-items: center;
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }

  &__dropdown-loading {
    .spinner {
      font-size: var(--text-2xl);
      animation: spin 1s linear infinite;
    }
  }

  &__dropdown-list {
    display: flex;
    flex-direction: column;
    padding: var(--space-2);
    gap: 2px;
  }
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
