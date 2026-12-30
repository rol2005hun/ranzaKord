<script setup lang="ts">
import { useLayoutStore } from '../../../core/stores/useLayoutStore';

import ThemePicker from '../../../theme/components/ThemePicker.vue';

const layoutStore = useLayoutStore();
const { locale } = useI18n({ useScope: 'global' });
</script>

<template>
  <div class="settings-panel">
    <h2 class="settings-panel__title">{{ $t('settings.categories.appearance') }}</h2>

    <ThemePicker />

    <AppSettingsSection>
      <AppSettingsItem
        :title="$t('settings.appearance.language.title')"
        :description="$t('settings.appearance.language.description')">
        <AppSelect
          v-model="locale"
          class="settings-select"
          :options="[
            { label: 'English', value: 'en', icon: 'twemoji:flag-united-states' },
            { label: 'Magyar', value: 'hu', icon: 'twemoji:flag-hungary' }
          ]" />
      </AppSettingsItem>

      <AppSettingsItem
        :title="$t('settings.appearance.visualizerStyle.title')"
        :description="$t('settings.appearance.visualizerStyle.description')"
        border>
        <AppSelect
          v-model="layoutStore.visualizerStyle"
          class="settings-select"
          :options="[
            {
              label: $t('player.visualizerStyles.circle'),
              value: 'circle',
              icon: 'ph:circle-bold'
            },
            { label: $t('player.visualizerStyles.bars'), value: 'bars', icon: 'ph:chart-bar-bold' },
            { label: $t('player.visualizerStyles.wave'), value: 'wave', icon: 'ph:wave-sine-bold' },
            {
              label: $t('player.visualizerStyles.particles'),
              value: 'particles',
              icon: 'ph:sparkle-bold'
            }
          ]" />
      </AppSettingsItem>
    </AppSettingsSection>
  </div>
</template>

<style lang="scss" scoped>
.settings-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);

  &__title {
    font-size: var(--text-2xl);
    font-weight: var(--font-weight-bold);
    color: var(--color-text-primary);
    margin-bottom: var(--space-4);
  }
}
</style>
