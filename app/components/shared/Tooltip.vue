<script setup lang="ts">
import { computeTooltipPlacement } from '@/utils/tooltip';

import type { TooltipPosition } from '@/types/tooltip.types';

interface Props {
  text?: string;
  position?: TooltipPosition;
  teleport?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  text: '',
  position: 'top',
  teleport: true
});

const wrapperRef = ref<HTMLElement | null>(null);
const tooltipRef = ref<HTMLElement | null>(null);
const isVisible = ref<boolean>(false);
const isPositioned = ref<boolean>(false);
const resolvedPosition = ref<TooltipPosition>(props.position);
const coords = ref<{ x: number; y: number }>({ x: 0, y: 0 });
let isTouch = false;

function measureAndPlace(): void {
  const triggerEl = wrapperRef.value;
  if (!triggerEl) return;

  const triggerRect = triggerEl.getBoundingClientRect();
  const width = tooltipRef.value?.offsetWidth || 80;
  const height = tooltipRef.value?.offsetHeight || 28;
  const placement = computeTooltipPlacement(triggerRect, width, height, props.position);

  coords.value = { x: placement.x, y: placement.y };
  resolvedPosition.value = placement.position;
  isPositioned.value = true;
}

function show(): void {
  if (isTouch || !props.text) return;
  isPositioned.value = false;
  isVisible.value = true;
  nextTick(() => {
    measureAndPlace();
  });
}

function hide(): void {
  isVisible.value = false;
  isPositioned.value = false;
}

function onPointerDown(event: PointerEvent): void {
  isTouch = event.pointerType === 'touch';
  if (isTouch) {
    hide();
  }
}

function onPointerMove(event: PointerEvent): void {
  if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
    isTouch = false;
  }
}

function onFocusIn(event: FocusEvent): void {
  if (isTouch) return;
  const target = event.target as HTMLElement | null;
  if (target?.matches?.(':focus-visible')) {
    show();
  }
}

onBeforeUnmount(() => {
  hide();
});

watch(
  () => props.text,
  (nextText: string) => {
    if (!nextText) {
      hide();
      return;
    }
    if (isVisible.value) {
      nextTick(() => {
        measureAndPlace();
      });
    }
  }
);
</script>

<template>
  <span
    ref="wrapperRef"
    class="tooltip-wrapper"
    data-has-app-tooltip="true"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @mouseenter="show"
    @mouseleave="hide"
    @focusin="onFocusIn"
    @focusout="hide"
    @click.capture="hide">
    <slot />
    <Teleport to="body" :disabled="!props.teleport">
      <Transition name="tooltip">
        <span
          v-if="isVisible && props.text"
          ref="tooltipRef"
          class="tooltip"
          :class="[`tooltip--${resolvedPosition}`, { 'tooltip--unpositioned': !isPositioned }]"
          :style="{ left: `${coords.x}px`, top: `${coords.y}px` }"
          aria-hidden="true">
          {{ props.text }}
        </span>
      </Transition>
    </Teleport>
  </span>
</template>

<style scoped lang="scss">
.tooltip-wrapper {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.tooltip {
  position: fixed;
  padding: 5px 10px;
  font-size: var(--text-xs);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-primary);
  background-color: var(--color-surface-raised);
  border: 1px solid var(--color-border-hover, var(--color-border));
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
  border-radius: var(--radius-md);
  max-width: 280px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
  user-select: none;
  z-index: 300000;
  line-height: var(--leading-normal);

  &--unpositioned {
    visibility: hidden;
  }
}

.tooltip-enter-active,
.tooltip-leave-active {
  transition:
    opacity var(--transition-fast),
    transform var(--transition-fast);
}

.tooltip-enter-from,
.tooltip-leave-to {
  &.tooltip--top {
    transform: translateY(4px) scale(0.96);
  }

  &.tooltip--bottom {
    transform: translateY(-4px) scale(0.96);
  }

  &.tooltip--left {
    transform: translateX(4px) scale(0.96);
  }

  &.tooltip--right {
    transform: translateX(-4px) scale(0.96);
  }
}

.tooltip-leave-to {
  opacity: 0;
}
</style>
