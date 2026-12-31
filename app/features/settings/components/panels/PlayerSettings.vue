<script setup lang="ts">
import { usePlayer } from '../../../player/composables/usePlayer';
import { usePlayerStore } from '../../../player/stores/usePlayerStore';

const CROSSFADE_SECONDS = [3, 5, 8, 10];

const playerStore = usePlayerStore();
const player = usePlayer();
</script>

<template>
  <div class="player-settings">
    <AppSettingsSection :title="$t('settings.player.playback')">
      <AppSettingsItem
        :title="$t('player.autoplay')"
        :description="$t('player.autoplayDescription')">
        <AppToggle v-model="playerStore.autoplayEnabled" />
      </AppSettingsItem>
      <AppSettingsItem
        :title="$t('core.settings.crossfade.title')"
        :description="$t('core.settings.crossfade.description')">
        <AppToggle v-model="playerStore.crossfadeEnabled" />
      </AppSettingsItem>
      <AppSettingsItem
        v-if="playerStore.crossfadeEnabled"
        :title="$t('core.settings.crossfade.duration')">
        <AppSelect
          v-model="playerStore.crossfadeDuration"
          :options="
            CROSSFADE_SECONDS.map((value) => ({
              value,
              label: $t('settings.player.seconds', { count: value })
            }))
          " />
      </AppSettingsItem>
      <AppSettingsItem
        v-if="playerStore.crossfadeEnabled"
        :title="$t('core.settings.crossfade.type')">
        <AppSelect
          v-model="playerStore.crossfadeType"
          :options="[
            { label: $t('core.settings.crossfade.types.linear'), value: 'linear' },
            { label: $t('core.settings.crossfade.types.dj'), value: 'dj' }
          ]" />
      </AppSettingsItem>
      <AppSettingsItem
        :title="$t('player.sponsorBlock.title')"
        :description="$t('player.sponsorBlock.description')">
        <AppToggle v-model="playerStore.sponsorBlockEnabled" />
      </AppSettingsItem>
    </AppSettingsSection>

    <AppSettingsSection :title="$t('settings.player.lyrics')">
      <AppSettingsItem
        :title="$t('core.settings.audioReactiveLyrics.title')"
        :description="$t('core.settings.audioReactiveLyrics.description')">
        <AppToggle v-model="playerStore.isAudioReactiveLyrics" />
      </AppSettingsItem>
      <AppSettingsItem
        :title="$t('player.karaokeMode')"
        :description="$t('player.karaokeDescription')">
        <AppToggle
          :model-value="player.isKaraoke.value"
          @update:model-value="player.toggleKaraoke()" />
      </AppSettingsItem>
    </AppSettingsSection>

    <AppSettingsSection :title="$t('settings.player.shortcuts')">
      <AppSettingsItem
        :title="$t('core.settings.globalShortcuts.title')"
        :description="$t('core.settings.globalShortcuts.description')">
        <AppToggle v-model="playerStore.globalShortcutsEnabled" />
      </AppSettingsItem>
    </AppSettingsSection>
  </div>
</template>

<style lang="scss" scoped>
.player-settings {
  display: flex;
  flex-direction: column;
  gap: var(--space-10);
}
</style>
