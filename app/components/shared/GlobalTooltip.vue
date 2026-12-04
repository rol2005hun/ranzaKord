<script setup lang="ts">
const { state, updatePlacement, hide, bindListeners, unbindListeners } = useGlobalTooltip();
const route = useRoute();
const tooltipRef = ref<HTMLElement | null>(null);

function syncMeasurement(): void {
  if (!state.value.visible) return;
  nextTick(() => {
    const el = tooltipRef.value;
    if (!el) return;
    updatePlacement(el.offsetWidth || 80, el.offsetHeight || 28);
  });
}

watch(
  () => [state.value.visible, state.value.text, state.value.positioned] as const,
  ([visible, , positioned]) => {
    if (visible && !positioned) {
      syncMeasurement();
    }
  }
);

watch(
  () => route.fullPath,
  () => {
    hide();
  }
);

onMounted(() => {
  bindListeners();
});

onBeforeUnmount(() => {
  unbindListeners();
});
</script>

<template>
  <Teleport to="body">
    <Transition name="tooltip">
      <span
        v-if="state.visible && state.text"
        ref="tooltipRef"
        class="tooltip"
        :class="[`tooltip--${state.position}`, { 'tooltip--unpositioned': !state.positioned }]"
        :style="{ left: `${state.x}px`, top: `${state.y}px` }"
        aria-hidden="true">
        {{ state.text }}
      </span>
    </Transition>
  </Teleport>
</template>

<style scoped lang="scss">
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
