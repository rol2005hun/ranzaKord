<script setup lang="ts">
import type { SearchResultType } from '../types/search.types';

interface Props {
  modelValue: 'all' | SearchResultType;
}
const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'update:modelValue', value: 'all' | SearchResultType): void;
}>();

const { t } = useI18n();

const tabs = computed(() => [
  { value: 'all', label: t('search.page.all') },
  { value: 'song', label: t('search.page.songs') },
  { value: 'video', label: t('search.page.videos') },
  { value: 'artist', label: t('search.page.artists') },
  { value: 'album', label: t('search.page.albums') },
  { value: 'profile', label: t('search.page.profiles') }
]);
</script>

<template>
  <div class="search-category-tabs">
    <button
      v-for="tab in tabs"
      :key="tab.value"
      class="search-category-tabs__tab"
      :class="{ 'search-category-tabs__tab--active': props.modelValue === tab.value }"
      @click="emit('update:modelValue', tab.value as 'all' | SearchResultType)">
      {{ tab.label }}
    </button>
  </div>
</template>

<style scoped lang="scss">
.search-category-tabs {
  display: flex;
  gap: var(--space-2);
  margin-bottom: var(--space-4);
  flex-wrap: wrap;

  &__tab {
    background-color: var(--card-surface, var(--color-surface));
    color: var(--color-text-primary);
    border: none;
    border-radius: 20px;
    padding: var(--space-2) var(--space-4);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    cursor: pointer;
    white-space: nowrap;
    transition:
      background-color var(--transition-fast),
      color var(--transition-fast);

    &:hover {
      background-color: var(--color-surface-hover);
    }

    &--active {
      background-color: var(--color-text-primary);
      color: var(--color-surface);

      &:hover {
        background-color: var(--color-text-primary);
      }
    }
  }
}
</style>
