<script setup lang="ts">
import { formatClock } from '../utils/formatClock';

const store = useDjStore();
const hands = useDjHandsStore();
const autoMix = useDjAutoMix();

const titleId = useId();
provide('settingsItemTitleId', titleId);

const { t } = useI18n({ useScope: 'global' });
const hint = computed(() => {
  if (!store.isAutoMixing) return t('dj.auto.off');
  if (hands.isHeld) return t('dj.auto.held');
  const plan = autoMix.plan.value;
  if (!plan) return t('dj.auto.on');
  const style = t(`dj.auto.styles.${plan.style}`);
  if (autoMix.isMixing.value) return t('dj.auto.mixing', { style });
  const { position, tempo } = store.decks[store.liveDeck];
  const seconds = Math.max(0, (autoMix.getStart(plan) - position) / (1 + tempo / 100));
  return t('dj.auto.next', { style, time: formatClock(seconds) });
});
const canMixNow = computed(
  () =>
    !autoMix.isMixing.value && store.decks.a.status === 'ready' && store.decks.b.status === 'ready'
);
</script>

<template>
  <div class="dj-auto-mix">
    <div class="dj-auto-mix__text">
      <p :id="titleId" class="dj-auto-mix__title">{{ $t('dj.auto.title') }}</p>
      <p class="dj-auto-mix__hint">
        {{ hint }}
      </p>
    </div>
    <AppButton
      v-if="store.isAutoMixing"
      variant="secondary"
      size="sm"
      :disabled="!canMixNow"
      @click="autoMix.mixNow">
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

  &__text {
    flex: 1 1 auto;
    width: 16.5rem;
    min-width: 0;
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
    font-variant-numeric: tabular-nums;
  }
}
</style>
