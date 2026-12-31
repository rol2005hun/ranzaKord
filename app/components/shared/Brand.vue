<script setup lang="ts">
defineProps<{
  collapsed?: boolean;
}>();
</script>

<template>
  <div class="app-brand" :class="{ 'app-brand--collapsed': collapsed }">
    <div v-show="!collapsed" class="app-brand__logo-wrapper">
      <img src="/logo.webp" alt="ranzaKonnect" height="34" class="app-brand__logo" />
    </div>

    <div v-show="collapsed" class="app-brand__logo-collapsed">
      <img src="/logo.webp" alt="ranzaKonnect" height="34" class="app-brand__logo" />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.app-brand {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  position: relative;

  &--collapsed {
    gap: var(--space-1);
  }

  &__logo-wrapper {
    position: relative;
    display: flex;
    align-items: center;
  }

  &__logo-collapsed {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
  }

  &__logo {
    flex-shrink: 0;
    height: 34px;
    width: auto;
    object-fit: contain;
    position: relative;
    z-index: 1;
  }
}
</style>

<style lang="scss">
[data-theme='light'] .app-brand__logo {
  filter: invert(1) hue-rotate(180deg);
}

[data-theme='black'] .app-brand__logo,
[data-theme='graphite'] .app-brand__logo {
  filter: grayscale(1) brightness(2);
}
</style>
