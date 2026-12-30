<script setup lang="ts">
import { NuxtLink } from '#components';

interface Props {
  to?: string;
  icon?: string;
  label: string;
  active?: boolean;
  isNew?: boolean;
  disabled?: boolean;
}

withDefaults(defineProps<Props>(), {
  to: undefined,
  icon: undefined,
  active: false,
  isNew: false,
  disabled: false
});
</script>

<template>
  <component
    :is="to && !disabled ? NuxtLink : 'button'"
    :to="disabled ? undefined : to"
    :aria-label="label"
    :aria-disabled="disabled"
    :disabled="disabled"
    data-tooltip-position="right"
    class="app-sidebar-item"
    :class="{ 'app-sidebar-item--active': active, 'app-sidebar-item--disabled': disabled }"
    exact-active-class="app-sidebar-item--active">
    <div class="app-sidebar-item__icon-wrapper">
      <AppIcon v-if="icon" :name="icon" class="app-sidebar-item__icon" />
    </div>
    <span class="app-sidebar__text">{{ label }}</span>
    <span v-if="isNew" class="app-sidebar-item__new-badge">{{ $t('core.nav.new') }}</span>
  </component>
</template>

<style lang="scss">
.app-sidebar-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 3rem;
  height: 3rem;
  margin: 0 0.75rem 4px 0.75rem;
  padding: 0;
  padding-left: 0.75rem;
  border-radius: var(--radius-lg);
  color: var(--color-text-secondary);
  text-decoration: none;
  background: none;
  border: none;
  cursor: pointer;
  font-size: var(--text-sm);
  font-weight: var(--font-weight-medium);
  white-space: nowrap;
  overflow: visible;
  transition:
    width 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    background-color var(--transition-fast),
    color var(--transition-fast);

  &:hover {
    background-color: var(--color-surface-hover);
    color: var(--color-text-primary);
  }

  &--active {
    background-color: var(--color-surface-raised);
    color: var(--color-text-primary);
  }

  &--disabled {
    opacity: 0.38;
    cursor: not-allowed;
    pointer-events: none;
  }

  &__icon-wrapper {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  &__icon {
    font-size: 1.5rem;
    flex-shrink: 0;
  }

  &__new-badge {
    position: absolute;
    top: 2px;
    right: -4px;
    background-color: var(--color-primary);
    color: var(--color-primary-foreground);
    font-size: 0.5rem;
    font-weight: 800;
    padding: 1px 5px;
    border-radius: var(--radius-full);
    text-transform: uppercase;
    z-index: 10;
    pointer-events: none;
    letter-spacing: 0.5px;
    border: 1px solid color-mix(in srgb, var(--color-surface) 50%, transparent);
  }

  .app-sidebar--expanded &__new-badge {
    position: static;
    margin-left: auto;
    margin-right: var(--space-1);
    padding: 1px 4px;
    font-size: 0.5625rem;
  }

  @media (max-width: 768px) {
    width: auto;
    height: auto;
    margin: 0;
    padding: var(--space-2);
    flex-direction: column;
    justify-content: center;

    .app-sidebar__text {
      display: none;
    }

    .app-sidebar-item__icon {
      font-size: 1.5rem;
    }
  }
}
</style>
