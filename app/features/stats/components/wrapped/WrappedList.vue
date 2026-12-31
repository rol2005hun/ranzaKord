<script setup lang="ts">
import type { WrappedListItem } from '../../types/stats.types';

interface Props {
  items: WrappedListItem[];
  isRound?: boolean;
}

withDefaults(defineProps<Props>(), { isRound: false });
const emit = defineEmits<{ select: [index: number] }>();
</script>

<template>
  <ol class="wrapped-list" :class="{ 'wrapped-list--round': isRound }">
    <li v-for="(item, index) in items" :key="item.key" class="wrapped-list__item">
      <span class="wrapped-list__rank">{{ index + 1 }}</span>
      <span class="wrapped-list__image">
        <AppCoverImage :src="item.imageUrl" :is-pending="item.isPending">
          {{ item.title.charAt(0) }}
        </AppCoverImage>
        <span
          v-if="!item.to"
          class="wrapped-list__play"
          :class="{ 'wrapped-list__play--active': item.isPlaying }"
          aria-hidden="true">
          <AppIcon :name="item.isPlaying ? 'ph:pause-fill' : 'ph:play-fill'" />
        </span>
      </span>
      <span class="wrapped-list__info">
        <NuxtLink v-if="item.to" :to="item.to" class="wrapped-list__title">
          {{ item.title }}
        </NuxtLink>
        <button
          v-else
          type="button"
          class="wrapped-list__title"
          :aria-pressed="item.isPlaying"
          @click="emit('select', index)">
          {{ item.title }}
        </button>
        <AppTrackArtists
          v-if="item.artist"
          class="wrapped-list__subtitle"
          :track="{ artist: item.artist }" />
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
    position: relative;
    display: grid;
    grid-template-columns: 56px clamp(40px, 9cqh - 14px, 84px) minmax(0, 1fr) auto;
    gap: 20px;
    align-items: center;
    padding: clamp(4px, 1cqh, 9px) 0;
    font-size: clamp(19px, 1.9cqw, 27px);
    font-weight: var(--font-weight-semibold);

    &:has(.wrapped-list__title:hover)::before {
      content: '';
      position: absolute;
      inset: 0 -12px;
      border-radius: 14px;
      background: color-mix(in srgb, var(--slide-fg) 12%, transparent);
      pointer-events: none;
    }
  }

  &__rank,
  &__value {
    font-variant-numeric: tabular-nums;
  }

  &__value {
    font-weight: var(--font-weight-medium);
  }

  &__image {
    position: relative;
    aspect-ratio: 1;
    border-radius: 10px;
  }

  &--round &__image {
    border-radius: 50%;
  }

  &__play {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    border-radius: inherit;
    background: color-mix(in srgb, var(--color-bg) 55%, transparent);
    font-size: 24px;
    opacity: 0;
    transition: opacity var(--transition-fast);

    &--active {
      opacity: 1;
    }

    @media (hover: none) {
      opacity: 1;
    }
  }

  &__item:has(.wrapped-list__title:hover, .wrapped-list__title:focus-visible) &__play {
    opacity: 1;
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

  &__title {
    max-width: 100%;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
    text-decoration: none;
    cursor: pointer;

    &::after {
      content: '';
      position: absolute;
      inset: 0 -12px;
    }
  }

  &__subtitle {
    --color-primary: var(--slide-fg);

    position: relative;
    z-index: 1;
    width: fit-content;
    max-width: 100%;
    font-size: 15px;
    font-weight: var(--font-weight-regular, 400);

    :deep(.app-track-artists__link) {
      display: inline-block;
      line-height: 24px;
    }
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
