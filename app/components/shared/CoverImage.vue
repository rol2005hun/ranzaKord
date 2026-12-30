<script setup lang="ts">
import { retryImageOnError } from '@/utils/imageRetry';

interface Props {
  src?: string;
  fallbackSrc?: string;
  alt?: string;
  isPending?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  src: undefined,
  fallbackSrc: undefined,
  alt: '',
  isPending: false
});

const isLoaded = ref(false);
const isFailed = ref(false);
const isFallback = ref(false);

const currentSrc = computed(() => (isFallback.value ? props.fallbackSrc : props.src));
const hasImage = computed(() => Boolean(currentSrc.value) && !isFailed.value);
const isSkeleton = computed(() => (hasImage.value ? !isLoaded.value : props.isPending));

watch(
  () => props.src,
  () => {
    isLoaded.value = false;
    isFailed.value = false;
    isFallback.value = false;
  }
);

function onError(event: Event): void {
  if (!isFallback.value && props.fallbackSrc && props.fallbackSrc !== props.src) {
    isFallback.value = true;
    return;
  }
  retryImageOnError(event, () => {
    isFailed.value = true;
  });
}
</script>

<template>
  <span class="cover-image">
    <AppSkeleton v-if="isSkeleton" class="cover-image__skeleton" border-radius="inherit" />
    <span v-else-if="!hasImage" class="cover-image__fallback" aria-hidden="true">
      <slot />
    </span>
    <img
      v-if="hasImage"
      :key="currentSrc"
      :src="currentSrc"
      :alt="alt"
      class="cover-image__img"
      data-managed-retry="true"
      referrerpolicy="no-referrer"
      :class="{ 'cover-image__img--loaded': isLoaded }"
      @load="isLoaded = true"
      @error="onError" />
  </span>
</template>

<style scoped lang="scss">
.cover-image {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: inherit;

  &__skeleton,
  &__fallback {
    position: absolute;
    inset: 0;
  }

  &__fallback {
    display: grid;
    place-items: center;
    background: var(--cover-fallback-bg, var(--color-surface-raised));
    color: var(--cover-fallback-color, var(--color-text-secondary));
    font-weight: var(--font-weight-semibold);
  }

  &__img {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: var(--cover-position, center);
    opacity: 0;
    transition: opacity 0.3s ease;

    &--loaded {
      opacity: 1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    &__img {
      transition: none;
    }
  }
}
</style>
