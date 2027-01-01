<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

interface Props {
  name: string;
  label: string;
  image?: string;
  to?: string;
  isRound?: boolean;
  isActive?: boolean;
  isPlaying?: boolean;
  isLoading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  image: undefined,
  to: undefined,
  isRound: false,
  isActive: false,
  isPlaying: false,
  isLoading: false
});

const emit = defineEmits<{
  (e: 'play'): void;
}>();

const isPaused = computed(() => !props.isActive || !props.isPlaying);
</script>

<template>
  <div
    class="recap-tile"
    :class="{
      'recap-tile--round': isRound,
      'recap-tile--active': isActive || isLoading,
      'recap-tile--whole': !to
    }">
    <button
      type="button"
      class="recap-tile__cover"
      :aria-label="`${$t(isPaused ? 'home.play' : 'home.weekly.pause')}: ${name}`"
      @click="emit('play')">
      <AppCoverImage
        :src="resizeImageUrl(image, IMAGE_SIZE.thumb)"
        :is-pending="image === undefined">
        {{ name.charAt(0) }}
      </AppCoverImage>
      <span class="recap-tile__overlay">
        <AppSpinner v-if="isLoading" size="sm" />
        <AppIcon v-else size="1.5rem" :name="isPaused ? 'ph:play-fill' : 'ph:pause-fill'" />
      </span>
    </button>
    <NuxtLink v-if="to" :to="to" class="recap-tile__text">
      <strong class="recap-tile__name">{{ name }}</strong>
      <span class="recap-tile__label">{{ label }}</span>
    </NuxtLink>
    <div v-else class="recap-tile__text">
      <strong class="recap-tile__name">{{ name }}</strong>
      <span class="recap-tile__label">{{ label }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.recap-tile {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;

  &__cover {
    --spinner-color: #ffffff;

    position: relative;
    flex-shrink: 0;
    width: 64px;
    height: 64px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    color: inherit;
    font: inherit;
    font-size: 1.5rem;
    cursor: pointer;

    &:focus-visible {
      outline: 2px solid var(--color-border-focus);
      outline-offset: 2px;
    }
  }

  &--round &__cover {
    border-radius: 50%;
  }

  &--whole &__cover::after {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    content: '';
  }

  &--whole &__cover {
    position: static;
  }

  &__overlay {
    position: absolute;
    top: 0;
    left: 0;
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    border-radius: var(--radius-md);
    background: rgb(0 0 0 / 0.5);
    color: #ffffff;
    opacity: 0;
    transition: opacity var(--transition-fast);
  }

  &--round &__overlay {
    border-radius: 50%;
  }

  &--active &__overlay,
  &--whole:hover &__overlay,
  &__cover:hover &__overlay,
  &__cover:focus-visible &__overlay {
    opacity: 1;
  }

  &__text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    color: var(--color-text-primary);
    text-decoration: none;
  }

  &__name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 1.125rem;
    font-weight: var(--font-weight-semibold);
  }

  &__text:hover &__name,
  &--whole:hover &__name {
    text-decoration: underline;
  }

  &--active &__name {
    color: var(--color-primary);
  }

  &__label {
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }

  @media (hover: none) {
    &__overlay {
      background: rgb(0 0 0 / 0.3);
      opacity: 1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    &__overlay {
      transition: none;
    }
  }
}
</style>
