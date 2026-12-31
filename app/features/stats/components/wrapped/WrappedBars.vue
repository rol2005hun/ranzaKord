<script setup lang="ts">
import type { WrappedBar } from '../../types/stats.types';

interface Props {
  bars: WrappedBar[];
  label: string;
  isDense?: boolean;
}

withDefaults(defineProps<Props>(), { isDense: false });
</script>

<template>
  <div
    class="wrapped-bars"
    :class="{ 'wrapped-bars--dense': isDense }"
    role="img"
    :aria-label="label">
    <div v-for="bar in bars" :key="bar.key" class="wrapped-bars__column">
      <div class="wrapped-bars__track">
        <div
          class="wrapped-bars__bar"
          :class="{ 'wrapped-bars__bar--highlighted': bar.isHighlighted }"
          :style="{ '--bar-height': `${bar.heightPercent}%`, '--bar-index': bar.key }" />
      </div>
      <span class="wrapped-bars__label">{{ bar.label }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.wrapped-bars {
  display: flex;
  gap: clamp(4px, 0.9cqw, 12px);
  max-width: 1120px;
  height: clamp(110px, 40cqh - 150px, 220px);

  &--dense {
    gap: 6px;
    height: clamp(120px, 60cqh - 200px, 330px);
  }

  &__column {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    align-items: center;
    min-width: 0;
  }

  &__track {
    display: flex;
    flex: 1;
    align-items: flex-end;
    width: 100%;
    min-height: 0;
  }

  &__bar {
    width: 100%;
    height: max(3px, var(--bar-height));
    border-radius: 5px 5px 0 0;
    background: currentColor;
    opacity: 0.34;
    transform-origin: bottom;
    animation: bar-grow 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both;
    animation-delay: calc(var(--bar-index) * 20ms);

    &--highlighted {
      opacity: 1;
    }
  }

  &__label {
    height: 20px;
    font-size: var(--text-sm);
    line-height: 20px;
    white-space: nowrap;
  }
}

@keyframes bar-grow {
  from {
    transform: scaleY(0);
  }
}

@container wrapped (max-width: 700px) {
  .wrapped-bars {
    gap: 4px;
    height: clamp(110px, 24cqh, 200px);

    &--dense {
      gap: 3px;
      height: clamp(110px, 28cqh, 220px);
    }

    &__label {
      font-size: var(--text-xs);
    }

    &:not(.wrapped-bars--dense) .wrapped-bars__label {
      font-size: 10px;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .wrapped-bars__bar {
    animation: none;
  }
}
</style>
