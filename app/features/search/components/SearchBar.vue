<script setup lang="ts">
import type { SearchInputExpose } from '@/types';
import type { SearchResult, CategorizedSearchResults } from '../types/search.types';

interface Props {
  disabled?: boolean;
}

withDefaults(defineProps<Props>(), {
  disabled: false
});

const route = useRoute();
const router = useRouter();

const localQuery = ref((route.query.q as string) || '');
const isDropdownOpen = ref(false);
const isLoading = ref(false);
const dropdownItems = ref<SearchResult[]>([]);
const searchInputRef = ref<SearchInputExpose | null>(null);

let debounceTimer: ReturnType<typeof setTimeout> | null = null;

watch(
  () => route.query.q,
  (newQ) => {
    if (newQ && typeof newQ === 'string' && !isDropdownOpen.value) {
      localQuery.value = newQ;
    }
  }
);

function onQueryUpdate(text: string): void {
  localQuery.value = text;

  if (text.trim().length === 0) {
    isDropdownOpen.value = false;
    dropdownItems.value = [];
    return;
  }

  isDropdownOpen.value = true;
  isLoading.value = true;

  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(async () => {
    try {
      const data = await $fetch<CategorizedSearchResults>(
        useApiUrl(`/api/search?q=${encodeURIComponent(text.trim())}`)
      );
      const items: SearchResult[] = [];
      const seenIds = new Set<string>();

      if (data && typeof data === 'object') {
        if (data.topResult) {
          items.push(data.topResult);
          seenIds.add(data.topResult.id);
        }

        if (Array.isArray(data.songs)) {
          for (const song of data.songs) {
            if (!seenIds.has(song.id)) {
              items.push(song);
              seenIds.add(song.id);
            }
          }
        }
      }

      dropdownItems.value = items.slice(0, 5);
    } catch {
      dropdownItems.value = [];
    } finally {
      isLoading.value = false;
    }
  }, 350);
}

function onFocus(): void {
  if (localQuery.value.trim().length > 0) {
    isDropdownOpen.value = true;
  }
}

function onBlur(): void {
  setTimeout(() => {
    isDropdownOpen.value = false;
  }, 200);
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Enter') {
    const text = localQuery.value.trim();
    if (text) {
      isDropdownOpen.value = false;
      searchInputRef.value?.blur();
      router.push({ path: '/search', query: { q: text } });
    }
  } else if (event.key === 'Escape') {
    isDropdownOpen.value = false;
    searchInputRef.value?.blur();
  }
}

function onClear(): void {
  localQuery.value = '';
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
    :placeholder="disabled ? $t('core.offline.disabled') : $t('search.placeholder')"
    :aria-label="disabled ? $t('core.offline.disabled') : $t('search.placeholder')"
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
          @click="isDropdownOpen = false" />
      </div>
    </div>
  </AppSearchInput>
</template>

<style scoped lang="scss">
.search-bar {
  max-width: 600px;
  z-index: 101;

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
