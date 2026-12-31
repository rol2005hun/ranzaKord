<script setup lang="ts">
import { createLensMap, supportsLens } from '../utils/glassLens';

const LENS_DEPTH = 18;

const surfaceRef = ref<HTMLElement | null>(null);
const width = ref(0);
const height = ref(0);
const isSupported = ref(false);
const filterId = `glass-lens-${useId()}`;

const lensMap = computed(() =>
  isSupported.value && width.value > LENS_DEPTH * 2 && height.value > LENS_DEPTH * 2
    ? createLensMap(width.value, height.value, LENS_DEPTH)
    : ''
);

const surfaceStyle = computed(() =>
  lensMap.value ? { backdropFilter: `blur(7px) saturate(1.6) url(#${filterId})` } : undefined
);

useResizeObserver(surfaceRef, () => {
  width.value = surfaceRef.value?.offsetWidth ?? 0;
  height.value = surfaceRef.value?.offsetHeight ?? 0;
});

onMounted(() => {
  isSupported.value = supportsLens(navigator.userAgent, navigator.hardwareConcurrency);
});
</script>

<template>
  <div ref="surfaceRef" class="glass-lens" :style="surfaceStyle" aria-hidden="true">
    <svg v-if="lensMap" width="0" height="0" class="glass-lens__filter">
      <filter
        :id="filterId"
        x="0"
        y="0"
        :width="width"
        :height="height"
        filterUnits="userSpaceOnUse"
        color-interpolation-filters="sRGB">
        <feImage :href="lensMap" x="0" y="0" :width="width" :height="height" result="map" />
        <feDisplacementMap
          in="SourceGraphic"
          in2="map"
          scale="60"
          xChannelSelector="R"
          yChannelSelector="B" />
      </filter>
    </svg>
  </div>
</template>

<style scoped lang="scss">
.glass-lens {
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background: var(--glass-fill-strong);
  box-shadow: var(--glass-shadow);
  backdrop-filter: blur(24px) saturate(1.6);
  pointer-events: none;

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    padding: 1.3px;
    border-radius: inherit;
    background: var(--glass-edge);
    mask:
      linear-gradient(#000 0 0) content-box exclude,
      linear-gradient(#000 0 0);
  }

  &__filter {
    position: absolute;
  }

  @media (prefers-reduced-transparency: reduce) {
    background: var(--color-surface);
    backdrop-filter: none !important;
  }
}
</style>
