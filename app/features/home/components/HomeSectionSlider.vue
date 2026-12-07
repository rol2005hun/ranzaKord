<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

interface Props {
  variant?: 'mixes' | 'radios' | 'tracks';
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'tracks'
});

const trackRef = ref<HTMLElement | null>(null);
const canScrollLeft = ref(false);
const canScrollRight = ref(false);
let pageScrollStep = 0;

function getTargetCardWidth(viewportWidth: number): number {
  const isMobile = viewportWidth <= 768;
  if (props.variant === 'mixes' || props.variant === 'radios') {
    return isMobile ? 170 : 210;
  }
  return isMobile ? 135 : 165;
}

function updateCardSizing() {
  const el = trackRef.value;
  if (!el || typeof window === 'undefined') return;
  const containerWidth = el.clientWidth;
  if (containerWidth <= 0) return;

  const style = window.getComputedStyle(el);
  const gapRaw = Number.parseFloat(style.columnGap || style.gap || '16');
  const gap = Number.isFinite(gapRaw) ? gapRaw : 16;
  const targetWidth = getTargetCardWidth(window.innerWidth);
  const count = Math.max(1, Math.round((containerWidth + gap) / (targetWidth + gap)));
  const exactWidth = (containerWidth - (count - 1) * gap) / count;

  el.style.setProperty('--slider-card-width', `${exactWidth}px`);
  pageScrollStep = containerWidth + gap;
}

function updateScrollState() {
  const el = trackRef.value;
  if (!el) return;
  canScrollLeft.value = el.scrollLeft > 10;
  canScrollRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 10;
}

function updateLayout() {
  updateCardSizing();
  updateScrollState();
}

function scroll(direction: 'left' | 'right') {
  const el = trackRef.value;
  if (!el) return;
  const scrollAmount = pageScrollStep > 0 ? pageScrollStep : Math.max(280, el.clientWidth * 0.75);
  el.scrollBy({
    left: direction === 'left' ? -scrollAmount : scrollAmount,
    behavior: 'smooth'
  });
}

let resizeObserver: ResizeObserver | null = null;
let mutationObserver: MutationObserver | null = null;

onMounted(() => {
  const el = trackRef.value;
  if (!el) return;
  el.addEventListener('scroll', updateScrollState, { passive: true });
  nextTick(() => updateLayout());

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      updateLayout();
    });
    resizeObserver.observe(el);
  }

  if (typeof MutationObserver !== 'undefined') {
    mutationObserver = new MutationObserver(() => {
      updateLayout();
    });
    mutationObserver.observe(el, { childList: true });
  }

  window.addEventListener('resize', updateLayout, { passive: true });
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  mutationObserver?.disconnect();
  const el = trackRef.value;
  if (el) {
    el.removeEventListener('scroll', updateScrollState);
  }
  window.removeEventListener('resize', updateLayout);
});
</script>

<template>
  <div class="home-slider" :class="`home-slider--${variant}`">
    <div v-if="$slots.header || canScrollLeft || canScrollRight" class="home-slider__header">
      <div class="home-slider__header-content">
        <slot name="header" />
      </div>
      <div v-if="canScrollLeft || canScrollRight" class="home-slider__controls">
        <button
          type="button"
          class="home-slider__btn"
          :disabled="!canScrollLeft"
          :aria-label="$t('home.scrollLeft')"
          :data-tooltip="$t('home.scrollLeft')"
          @click="scroll('left')">
          <AppIcon name="ph:caret-left-bold" />
        </button>
        <button
          type="button"
          class="home-slider__btn"
          :disabled="!canScrollRight"
          :aria-label="$t('home.scrollRight')"
          :data-tooltip="$t('home.scrollRight')"
          @click="scroll('right')">
          <AppIcon name="ph:caret-right-bold" />
        </button>
      </div>
    </div>

    <div ref="trackRef" class="home-slider__track">
      <slot />
    </div>
  </div>
</template>

<style scoped lang="scss">
.home-slider {
  position: relative;
  width: 100%;

  &__track {
    display: flex;
    gap: var(--space-4);
    overflow-x: auto;
    scroll-behavior: smooth;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
    padding: var(--space-2) 0;
    margin-top: calc(var(--space-2) * -1);

    &::-webkit-scrollbar {
      display: none;
    }

    :deep(> *) {
      flex: 0 0 auto;
      scroll-snap-align: start;
    }
  }

  &--mixes,
  &--radios {
    :deep(.home-mix-card),
    :deep(.home-radio-card),
    :deep(.home-dashboard__mix-skeleton) {
      width: var(--slider-card-width, 210px);
    }
  }

  &--tracks {
    :deep(.track-card),
    :deep(.home-dashboard__skeleton) {
      width: var(--slider-card-width, 165px);
    }
  }

  &__header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-4);
    margin-bottom: var(--space-3);
  }

  &__header-content {
    min-width: 0;
  }

  &__controls {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-shrink: 0;
  }

  &__btn {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: 1px solid var(--color-border);
    background: var(--color-surface);
    color: var(--color-text-primary);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition:
      background-color 0.2s,
      border-color 0.2s,
      opacity 0.2s;

    &:hover:not(:disabled) {
      background: var(--color-surface-hover);
      border-color: var(--color-border-hover);
    }

    &:disabled {
      opacity: 0.35;
      cursor: default;
    }
  }
}

@media (max-width: 768px) {
  .home-slider {
    &--mixes,
    &--radios {
      :deep(.home-mix-card),
      :deep(.home-radio-card),
      :deep(.home-dashboard__mix-skeleton) {
        width: var(--slider-card-width, 170px);
      }
    }

    &--tracks {
      :deep(.track-card),
      :deep(.home-dashboard__skeleton) {
        width: var(--slider-card-width, 135px);
      }
    }
  }
}
</style>
