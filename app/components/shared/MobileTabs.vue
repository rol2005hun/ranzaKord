<script setup lang="ts">
const { mobileItems } = useMainNav();
const { isOffline } = useNetworkStatus();
</script>

<template>
  <nav class="mobile-tabs" :aria-label="$t('core.nav.menu')">
    <NuxtLink
      v-for="item in mobileItems"
      :key="item.to"
      :to="isOffline && item.to !== '/library' ? '/offline' : item.to"
      class="mobile-tabs__item"
      exact-active-class="mobile-tabs__item--active">
      <AppIcon :name="item.icon" class="mobile-tabs__icon" />
      <span class="mobile-tabs__label">{{ $t(item.label) }}</span>
      <span
        v-if="item.isNew"
        class="mobile-tabs__dot"
        role="img"
        :aria-label="$t('core.nav.new')" />
    </NuxtLink>
    <NuxtLink
      to="/settings"
      class="mobile-tabs__item"
      exact-active-class="mobile-tabs__item--active">
      <AppIcon name="ph:gear" class="mobile-tabs__icon" />
      <span class="mobile-tabs__label">{{ $t('core.nav.settings') }}</span>
    </NuxtLink>
  </nav>
</template>

<style scoped lang="scss">
.mobile-tabs {
  display: none;

  @media (max-width: 768px) {
    position: fixed;
    inset: auto 0 0;
    z-index: var(--z-player);
    display: flex;
    box-sizing: border-box;
    height: calc(var(--tabs-height) + var(--safe-area-bottom));
    padding: 0 var(--space-2) var(--safe-area-bottom);
    background: var(--color-bg);
  }

  &__dot {
    position: absolute;
    top: 8px;
    left: calc(50% + 10px);
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--color-primary);
  }

  &__item {
    position: relative;
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--color-text-secondary);
    font: inherit;
    font-size: var(--text-xs);
    font-weight: var(--font-weight-medium);
    text-decoration: none;
    cursor: pointer;

    &--active {
      color: var(--color-text-primary);
    }
  }

  &__icon {
    font-size: 1.5rem;
  }

  &__label {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
