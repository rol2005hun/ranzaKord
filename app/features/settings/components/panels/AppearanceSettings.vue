<script setup lang="ts">
import { useLayoutStore } from '../../../core/stores/useLayoutStore';

import ThemePicker from '../../../theme/components/ThemePicker.vue';

const layoutStore = useLayoutStore();
</script>

<template>
  <div class="settings-panel">
    <ThemePicker />

    <AppSettingsSection>
      <AppSettingsItem
        :title="$t('settings.appearance.visualizerStyle.title')"
        :description="$t('settings.appearance.visualizerStyle.description')">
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
}
</style>
