<script setup lang="ts">
const store = useDjStore();
const autoMix = useDjAutoMix();

const titleId = useId();
provide('settingsItemTitleId', titleId);

const canMixNow = computed(
  () =>
    store.isAutoMixing &&
    !autoMix.isMixing.value &&
    store.decks.a.status === 'ready' &&
    store.decks.b.status === 'ready'
);
</script>

<template>
  <div class="dj-auto-mix">
    <div>
      <p :id="titleId" class="dj-auto-mix__title">{{ $t('dj.auto.title') }}</p>
      <p class="dj-auto-mix__hint">
        {{ $t(store.isAutoMixing ? 'dj.auto.on' : 'dj.auto.off') }}
      </p>
    </div>
    <AppButton v-if="canMixNow" variant="secondary" size="sm" @click="autoMix.mixNow">
      {{ $t('dj.auto.mixNow') }}
    </AppButton>
    <AppToggle :model-value="store.isAutoMixing" @update:model-value="autoMix.toggle" />
  </div>
</template>

<style scoped lang="scss">
.dj-auto-mix {
  display: flex;
  align-items: center;
  gap: var(--space-4);

  > :first-child {
    flex: 1;
  }

  &__title,
  &__hint {
    margin: 0;
  }

  &__title {
    font-weight: var(--font-weight-medium);
  }

  &__hint {
    color: var(--color-text-secondary);
    font-size: 0.8125rem;
  }
}
</style>
