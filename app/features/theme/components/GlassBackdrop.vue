<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import { drawSoftImage } from '../utils/softImage';

interface Props {
  isContained?: boolean;
}

withDefaults(defineProps<Props>(), { isContained: false });

const playerStore = usePlayerStore();
const canvases = ref<HTMLCanvasElement[]>([]);
const activeLayer = ref(-1);

const imageUrl = computed(() =>
  resizeImageUrl(playerStore.currentTrack?.thumbnailUrl, IMAGE_SIZE.thumb)
);

function showImage(url: string): void {
  const image = new Image();
  image.referrerPolicy = 'no-referrer';
  image.onload = () => {
    const nextLayer = activeLayer.value === 0 ? 1 : 0;
    const canvas = canvases.value[nextLayer];
    if (!canvas || imageUrl.value !== url) return;
    drawSoftImage(canvas, image);
    activeLayer.value = nextLayer;
  };
  image.src = url;
}

onMounted(() => {
  watch(
    imageUrl,
    (url) => {
      if (url) showImage(url);
      else activeLayer.value = -1;
    },
    { immediate: true }
  );
});
</script>

<template>
  <div
    class="glass-backdrop"
    :class="{ 'glass-backdrop--contained': isContained }"
    aria-hidden="true">
    <canvas
      v-for="layer in 2"
      :key="layer"
      ref="canvases"
      class="glass-backdrop__image"
      :class="{ 'glass-backdrop__image--visible': activeLayer === layer - 1 }" />
  </div>
</template>

<style scoped lang="scss">
.glass-backdrop {
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  background:
    radial-gradient(circle at 12% 18%, #2f6fb5, transparent 52%),
    radial-gradient(circle at 88% 12%, #7a4bb0, transparent 48%),
    radial-gradient(circle at 70% 92%, #b9583f, transparent 55%), #1d3350;
  pointer-events: none;

  &--contained {
    position: absolute;
    z-index: 0;
  }

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--color-bg) var(--glass-veil), transparent);
  }

  &__image {
    position: absolute;
    inset: -15%;
    width: 130%;
    height: 130%;
    opacity: 0;
    filter: saturate(1.5) brightness(var(--glass-brightness));
    transition: opacity 0.7s ease;

    &--visible {
      opacity: 1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    &__image {
      transition: none;
    }
  }
}
</style>
