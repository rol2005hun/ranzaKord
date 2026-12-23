<script setup lang="ts">
import { useAudioVisualizer } from '@/features/player/composables/useAudioVisualizer';
import { usePlayerStore } from '@/features/player/stores/usePlayerStore';

const playerStore = usePlayerStore();
const { applyReverbPreset, setStereoWidener, setBassBoost } = useAudioVisualizer();

const presets = {
  default: [2, 3.5, 2, 0, -0.5, 0, 1, 2, 2.5, 1.5],
  flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  dynamic: [3, 4, 2, -1, 0, 1, 2, 3, 3, 2],
  bassBoost: [6, 5, 4, 2, 0, 0, 0, 0, 0, 0],
  electronic: [5, 4, 1, 0, -2, -1, 1, 3, 4, 5],
  acoustic: [2, 2, 1, 1, 1, 0, 2, 2, 2, 1],
  pop: [-1, -1, 0, 2, 3, 3, 2, 1, 0, -1],
  rock: [4, 3, 1, -1, -2, -1, 1, 2, 3, 4]
};

const bands = [32, 64, 125, 250, 500, '1k', '2k', '4k', '8k', '16k'];

function setPreset(preset: keyof typeof presets) {
  if (presets[preset]) {
    playerStore.eqBands = [...presets[preset]];
  }
}

watch(
  () => playerStore.eqPreset,
  (newVal) => {
    if (newVal !== 'custom') {
      setPreset(newVal as keyof typeof presets);
    }
  }
);

function onSliderChange() {
  playerStore.eqPreset = 'custom';
}

function onSpatialToggle(val: boolean) {
  playerStore.setSpatialAudio(val);
}

function onWidenerToggle(val: boolean) {
  playerStore.setStereoWidener(val);
  setStereoWidener(val);
}

function onSlowedReverbToggle(val: boolean) {
  playerStore.setSlowedReverb(val);
  applyReverbPreset(playerStore.reverbPreset);
}

function onNightcoreToggle(val: boolean) {
  playerStore.setNightcore(val);
  applyReverbPreset(playerStore.reverbPreset);
}

function onReverbChange(val: string | number) {
  const preset = String(val);
  playerStore.reverbPreset = preset as
    'none' | 'room' | 'hall' | 'cathedral' | 'shower' | 'muffled';
  applyReverbPreset(preset);
}

function onBassBoostToggle(val: boolean) {
  playerStore.bassBoostEnabled = val;
  setBassBoost(val);
}

function onSpeedSliderChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const speed = Number.parseFloat(target.value);
  if (!Number.isNaN(speed)) {
    playerStore.setSpeed(speed);
  }
}

function resetSpeed() {
  playerStore.setSpeed(1.0);
  playerStore.preservesPitch = true;
}
</script>

<template>
  <div class="settings-panel">
    <h2 class="settings-panel__title">{{ $t('settings.categories.audio') }}</h2>

    <AppSettingsSection>
      <AppSettingsItem
        :title="$t('settings.audio.slowedReverb.title')"
        :description="$t('settings.audio.slowedReverb.description')">
        <AppToggle
          :model-value="playerStore.isSlowedReverb"
          @update:model-value="onSlowedReverbToggle" />
      </AppSettingsItem>

      <AppSettingsItem
        :title="$t('settings.audio.nightcore.title')"
        :description="$t('settings.audio.nightcore.description')">
        <AppToggle :model-value="playerStore.isNightcore" @update:model-value="onNightcoreToggle" />
      </AppSettingsItem>

      <AppSettingsItem
        :title="$t('settings.audio.speed.title')"
        :description="$t('settings.audio.speed.description')">
        <div class="speed-controls">
          <span class="speed-value">{{ playerStore.playbackSpeed.toFixed(2) }}x</span>
          <input
            type="range"
            min="0.5"
            max="2.0"
            step="0.05"
            :value="playerStore.playbackSpeed"
            class="speed-slider"
            :style="{
              '--speed-progress': `${Math.max(
                0,
                Math.min(100, ((playerStore.playbackSpeed - 0.5) / 1.5) * 100)
              )}%`
            }"
            :aria-label="$t('settings.audio.speed.title')"
            @input="onSpeedSliderChange" />
          <div class="speed-reset-slot">
            <AppButton
              variant="secondary"
              size="sm"
              class="speed-reset-btn"
              :class="{ 'speed-reset-btn--hidden': playerStore.playbackSpeed === 1.0 }"
              @click="resetSpeed">
              <AppIcon name="ph:arrow-counter-clockwise-bold" />
              1.0x
            </AppButton>
          </div>
        </div>
      </AppSettingsItem>

      <AppSettingsItem
        :title="$t('settings.audio.speed.preservePitch')"
        :description="$t('settings.audio.speed.preservePitchDescription')">
        <AppToggle
          v-model="playerStore.preservesPitch"
          :disabled="playerStore.playbackSpeed === 1.0" />
      </AppSettingsItem>

      <AppSettingsItem
        :title="$t('settings.audio.reverb.title')"
        :description="$t('settings.audio.reverb.description')">
        <AppSelect
          :model-value="playerStore.reverbPreset"
          class="settings-select"
          :options="[
            {
              label: $t('settings.audio.reverb.presets.none'),
              value: 'none',
              icon: 'ph:prohibit-bold'
            },
            {
              label: $t('settings.audio.reverb.presets.room'),
              value: 'room',
              icon: 'ph:house-bold'
            },
            {
              label: $t('settings.audio.reverb.presets.hall'),
              value: 'hall',
              icon: 'ph:buildings-bold'
            },
            {
              label: $t('settings.audio.reverb.presets.cathedral'),
              value: 'cathedral',
              icon: 'ph:church-bold'
            },
            {
              label: $t('settings.audio.reverb.presets.shower'),
              value: 'shower',
              icon: 'ph:drop-bold'
            },
            {
              label: $t('settings.audio.reverb.presets.muffled'),
              value: 'muffled',
              icon: 'ph:door-bold'
            }
          ]"
          @update:model-value="onReverbChange" />
      </AppSettingsItem>

      <AppSettingsItem
        :title="$t('settings.audio.spatialAudio.title')"
        :description="$t('settings.audio.spatialAudio.description')">
        <AppToggle
          :model-value="playerStore.isSpatialAudio"
          @update:model-value="onSpatialToggle" />
      </AppSettingsItem>

      <AppSettingsItem
        :title="$t('settings.audio.stereoWidener.title')"
        :description="$t('settings.audio.stereoWidener.description')">
        <AppToggle
          :model-value="playerStore.isStereoWidener"
          @update:model-value="onWidenerToggle" />
      </AppSettingsItem>

      <AppSettingsItem
        :title="$t('settings.audio.bassBoost.title')"
        :description="$t('settings.audio.bassBoost.description')">
        <AppToggle
          :model-value="playerStore.bassBoostEnabled"
          @update:model-value="onBassBoostToggle" />
      </AppSettingsItem>

      <AppSettingsItem
        :title="$t('settings.audio.eq.title')"
        :description="$t('settings.audio.eq.description')">
        <AppToggle v-model="playerStore.eqEnabled" />
      </AppSettingsItem>

      <div v-if="playerStore.eqEnabled" class="eq-container">
        <div class="eq-header">
          <label class="eq-header__label">{{ $t('settings.audio.eq.preset') }}</label>
          <AppSelect
            v-model="playerStore.eqPreset"
            class="settings-select"
            :options="[
              {
                label: $t('settings.audio.eq.presets.default'),
                value: 'default',
                icon: 'ph:equalizer-bold'
              },
              { label: $t('settings.audio.eq.presets.flat'), value: 'flat', icon: 'ph:minus-bold' },
              {
                label: $t('settings.audio.eq.presets.dynamic'),
                value: 'dynamic',
                icon: 'ph:sparkle-bold'
              },
              {
                label: $t('settings.audio.eq.presets.bassBoost'),
                value: 'bassBoost',
                icon: 'ph:speaker-hifi-bold'
              },
              {
                label: $t('settings.audio.eq.presets.electronic'),
                value: 'electronic',
                icon: 'ph:lightning-bold'
              },
              {
                label: $t('settings.audio.eq.presets.acoustic'),
                value: 'acoustic',
                icon: 'ph:guitar-bold'
              },
              {
                label: $t('settings.audio.eq.presets.pop'),
                value: 'pop',
                icon: 'ph:microphone-stage-bold'
              },
              { label: $t('settings.audio.eq.presets.rock'), value: 'rock', icon: 'ph:fire-bold' },
              {
                label: $t('settings.audio.eq.presets.custom'),
                value: 'custom',
                icon: 'ph:sliders-horizontal-bold'
              }
            ]" />
        </div>

        <div class="eq-sliders">
          <div v-for="(val, idx) in playerStore.eqBands" :key="idx" class="eq-slider-col">
            <span class="eq-slider-val">{{ (val ?? 0) > 0 ? '+' : '' }}{{ val ?? 0 }}</span>
            <input
              v-model.number="playerStore.eqBands[idx]"
              type="range"
              min="-12"
              max="12"
              step="0.5"
              class="eq-slider"
              :style="{ '--val': `${(((playerStore.eqBands[idx] || 0) + 12) / 24) * 100}%` }"
              :aria-label="`EQ Band ${bands[idx]}`"
              @input="onSliderChange" />
            <span class="eq-slider-label">{{ bands[idx] }}</span>
          </div>
        </div>
      </div>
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

.eq-container {
  padding: var(--space-6);
  border-top: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.eq-header {
  display: flex;
  align-items: center;
  justify-content: space-between;

  &__label {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    color: var(--color-text-primary);
  }
}

.eq-sliders {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 200px;
  gap: var(--space-2);
  padding-top: var(--space-4);
}

.eq-slider-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  height: 100%;
}

.eq-slider-val {
  font-size: 11px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}

.eq-slider-label {
  font-size: 11px;
  color: var(--color-text-secondary);
  font-weight: var(--font-weight-medium);
}

.eq-slider {
  writing-mode: vertical-lr;
  direction: rtl;
  width: 16px;
  height: 140px;
  cursor: pointer;

  --thumb-offset-x: -5px;
  --thumb-offset-y: 0px;

  &::-webkit-slider-runnable-track {
    box-sizing: border-box;
    background: linear-gradient(
      to top,
      var(--color-primary) var(--val, 50%),
      var(--color-surface-hover) var(--val, 50%)
    );
    border-radius: var(--radius-full);
    width: 4px;
    height: 100%;
    border: 1px solid var(--color-border);
  }

  &::-webkit-slider-thumb {
    box-sizing: border-box;
    -webkit-appearance: none;
    appearance: none;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #ffffff;
    border: 2px solid var(--color-primary);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
  }

  &:hover::-webkit-slider-thumb {
    transform: scale(1.2);
  }

  &::-moz-range-track {
    box-sizing: border-box;
    background: linear-gradient(
      to top,
      var(--color-primary) var(--val, 50%),
      var(--color-surface-hover) var(--val, 50%)
    );
    border-radius: var(--radius-full);
    width: 4px;
    height: 100%;
    border: 1px solid var(--color-border);
  }

  &::-moz-range-thumb {
    box-sizing: border-box;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #ffffff;
    border: 2px solid var(--color-primary);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
  }

  &:hover::-moz-range-thumb {
    transform: scale(1.2);
  }
}

.speed-controls {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-height: 36px;
}

.speed-value {
  font-size: var(--text-sm);
  font-weight: var(--font-weight-bold);
  color: var(--color-primary);
  width: 44px;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}

.speed-slider {
  -webkit-appearance: none;
  appearance: none;
  width: 150px;
  flex-shrink: 0;
  height: 6px;
  border-radius: var(--radius-full);
  background: transparent;
  cursor: pointer;
  outline: none;

  &::-webkit-slider-runnable-track {
    box-sizing: border-box;
    height: 6px;
    border-radius: var(--radius-full);
    background: linear-gradient(
      to right,
      var(--color-primary) var(--speed-progress, 33%),
      var(--color-surface-hover) var(--speed-progress, 33%)
    );
    border: 1px solid var(--color-border);
  }

  &::-webkit-slider-thumb {
    box-sizing: border-box;
    -webkit-appearance: none;
    appearance: none;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #ffffff;
    border: 2px solid var(--color-primary);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
    margin-top: -5px !important;
    transition: transform var(--transition-fast, 0.2s);
  }

  &:hover::-webkit-slider-thumb {
    transform: scale(1.2);
  }

  &::-moz-range-track {
    box-sizing: border-box;
    height: 6px;
    border-radius: var(--radius-full);
    background: linear-gradient(
      to right,
      var(--color-primary) var(--speed-progress, 33%),
      var(--color-surface-hover) var(--speed-progress, 33%)
    );
    border: 1px solid var(--color-border);
  }

  &::-moz-range-thumb {
    box-sizing: border-box;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #ffffff;
    border: 2px solid var(--color-primary);
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  }

  &:hover::-moz-range-thumb {
    transform: scale(1.2);
  }
}

.speed-reset-slot {
  width: 68px;
  display: flex;
  justify-content: flex-end;
  flex-shrink: 0;
}

.speed-reset-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-1) var(--space-2);
  font-size: var(--text-xs);
  font-weight: var(--font-weight-medium);
  border-radius: var(--radius-sm);
  white-space: nowrap;
  transition: opacity var(--transition-fast, 0.2s);

  &--hidden {
    opacity: 0;
    pointer-events: none;
    visibility: hidden;
  }
}

.settings-select {
  min-width: 190px;
}
</style>
