<script setup lang="ts">
import type { WrappedListItem } from '../../types/stats.types';

interface Props {
  items: WrappedListItem[];
  isRound?: boolean;
}

withDefaults(defineProps<Props>(), { isRound: false });
</script>

<template>
  <ol class="wrapped-list" :class="{ 'wrapped-list--round': isRound }">
    <li v-for="(item, index) in items" :key="item.key" class="wrapped-list__item">
      <span class="wrapped-list__rank">{{ index + 1 }}</span>
      <span class="wrapped-list__image">
        <AppCoverImage :src="item.imageUrl" :is-pending="item.isPending">
          {{ item.title.charAt(0) }}
        </AppCoverImage>
      </span>
      <span class="wrapped-list__info">
        <span class="wrapped-list__title">{{ item.title }}</span>
        <span v-if="item.subtitle" class="wrapped-list__subtitle">{{ item.subtitle }}</span>
      </span>
      <span class="wrapped-list__value">{{ item.value }}</span>
    </li>
  </ol>
</template>

<style scoped lang="scss">
.wrapped-list {
  max-width: 900px;
  margin: 0;
  padding: 0;
  list-style: none;

  &__item {
    display: grid;
    grid-template-columns: 56px clamp(40px, 9cqh - 14px, 84px) minmax(0, 1fr) auto;
    gap: 20px;
    align-items: center;
    padding: clamp(4px, 1cqh, 9px) 0;
    font-size: clamp(19px, 1.9cqw, 27px);
    font-weight: var(--font-weight-semibold);
  }

  &__rank,
  &__value {
    font-variant-numeric: tabular-nums;
  }

  &__value {
    font-weight: var(--font-weight-medium);
  }

  &__image {
    aspect-ratio: 1;
    border-radius: 10px;
  }

  &--round &__image {
    border-radius: 50%;
  }

  &__info {
    min-width: 0;
  }

  &__title,
  &__subtitle {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__subtitle {
    font-size: 15px;
    font-weight: var(--font-weight-regular, 400);
  }
}

@container wrapped (max-width: 700px) {
  .wrapped-list__item {
    grid-template-columns: 22px clamp(44px, 8cqh, 56px) minmax(0, 1fr) auto;
    gap: 12px;
    font-size: 17px;
  }
}
</style>
