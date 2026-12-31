<script setup lang="ts">
import type { IconButtonSize, IconButtonVariant, TooltipPosition } from '@/types/tooltip.types';

interface Props {
  label: string;
  icon?: string;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  tooltipPosition?: TooltipPosition;
  active?: boolean;
  disabled?: boolean;
  loading?: boolean;
  type?: 'button' | 'submit' | 'reset';
}

const props = withDefaults(defineProps<Props>(), {
  icon: undefined,
  variant: 'ghost',
  size: 'md',
  tooltipPosition: 'top',
  active: false,
  disabled: false,
  loading: false,
  type: 'button'
});
</script>

<template>
  <button
    :type="props.type"
    :disabled="props.disabled || props.loading"
    :aria-label="props.label"
    :aria-busy="props.loading"
    :data-tooltip="props.label"
    :data-tooltip-position="props.tooltipPosition"
    class="icon-btn"
    :class="[
      `icon-btn--${props.variant}`,
      `icon-btn--${props.size}`,
      { 'icon-btn--active': props.active }
    ]">
    <AppSpinner v-if="props.loading" size="sm" />
    <slot v-else>
      <AppIcon v-if="props.icon" :name="props.icon" />
    </slot>
  </button>
</template>

<style scoped lang="scss">
.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: var(--radius-full);
  cursor: pointer;
  flex-shrink: 0;
  padding: 0;
  user-select: none;
  transition:
    background-color var(--transition-fast),
    color var(--transition-fast),
    border-color var(--transition-fast),
    transform var(--transition-fast),
    opacity var(--transition-fast);

  &:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px var(--color-ring);
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  &--sm {
    width: 2rem;
    height: 2rem;
    font-size: var(--text-base);
  }

  &--md {
    width: 2.25rem;
    height: 2.25rem;
    font-size: var(--text-xl);
  }

  &--lg {
    width: 2.75rem;
    height: 2.75rem;
    font-size: var(--text-2xl);
  }

  &--ghost {
    background-color: transparent;
    color: var(--color-text-secondary);

    &:hover:not(:disabled) {
      background-color: var(--color-surface-hover);
      color: var(--color-text-primary);
    }
  }

  &--surface {
    background-color: var(--card-surface, var(--color-surface));
    color: var(--color-text-primary);
    border-color: var(--color-border);

    &:hover:not(:disabled) {
      background-color: var(--color-surface-hover);
    }
  }

  &--glass {
    background-color: var(--color-surface-glass);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    color: var(--color-text-primary);
    border-color: var(--color-border);

    &:hover:not(:disabled) {
      background-color: var(--color-surface-hover);
    }
  }

  &--danger {
    background-color: transparent;
    color: var(--color-danger);

    &:hover:not(:disabled) {
      background-color: var(--color-danger);
      color: var(--color-danger-foreground);
    }
  }

  &--active {
    color: var(--color-primary);
  }
}
</style>
