<script setup lang="ts">
import { useAudioVisualizer } from '@/features/player/composables/useAudioVisualizer';
import { usePlayerStore } from '@/features/player/stores/usePlayerStore';

const playerStore = usePlayerStore();
const { applyReverbPreset, setStereoWidener, setBassBoost } = useAudioVisualizer();
const output = useAudioOutput();

const presets = {
  default: [-2, -1, -1, -2, 0, 1, 2, 2, 1, 1],
  flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  dynamic: [3, 4, 2, -1, 0, 1, 2, 3, 3, 2],
  bassBoost: [6, 5, 4, 2, 0, 0, 0, 0, 0, 0],
  electronic: [5, 4, 1, 0, -2, -1, 1, 3, 4, 5],
  acoustic: [2, 2, 1, 1, 1, 0, 2, 2, 2, 1],
  pop: [-1, -1, 0, 2, 3, 3, 2, 1, 0, -1],
  rock: [4, 3, 1, -1, -2, -1, 1, 2, 3, 4]
};

const bands = ['32', '64', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];

const activePreset = computed(() => (playerStore.eqEnabled ? playerStore.eqPreset : 'flat'));

const presetIds = computed(() => {
  const ids = Object.keys(presets);
  return activePreset.value === 'custom' ? [...ids, 'custom'] : ids;
});

const { locale } = useI18n({ useScope: 'global' });
const speedLabel = computed(
  () =>
    `${new Intl.NumberFormat(locale.value, { minimumFractionDigits: 2 }).format(playerStore.playbackSpeed)}×`
);

const reverbPresets = ['none', 'room', 'hall', 'cathedral', 'shower', 'muffled'];

function selectPreset(value: string | number): void {
  const id = String(value);
  if (id in presets) playerStore.eqBands = [...presets[id as keyof typeof presets]];
  playerStore.eqPreset = id;
  playerStore.eqEnabled = true;
}

function getBandLevel(index: number): number {
  return playerStore.eqEnabled ? (playerStore.eqBands[index] ?? 0) : 0;
}

function formatBandLevel(index: number): string {
  const level = getBandLevel(index);
  return level > 0 ? `+${level}` : String(level);
}

function setBand(index: number, event: Event): void {
  if (!playerStore.eqEnabled) selectPreset('flat');
  playerStore.eqBands[index] = Number((event.target as HTMLInputElement).value);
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
  <div class="audio-settings">
    <AppSettingsSection v-if="output.isSupported.value" :title="$t('settings.audio.output.title')">
      <AppSettingsItem
        :title="$t('settings.audio.output.label')"
        :description="
          $t(
            output.needsPermission.value
              ? 'settings.audio.output.permission'
              : 'settings.audio.output.description'
          )
        ">
        <AppButton
          v-if="output.needsPermission.value"
          variant="secondary"
          :loading="output.isAsking.value"
          @click="output.askForNames()">
          {{ $t('settings.audio.output.show') }}
        </AppButton>
        <AppSelect
          v-else
          class="audio-settings__output"
          :model-value="output.activeId.value"
          :options="[
            { value: '', label: $t('settings.audio.output.default') },
            ...output.outputs.value.map(({ id, name }) => ({ value: id, label: name }))
          ]"
          @update:model-value="output.select(String($event))" />
      </AppSettingsItem>
    </AppSettingsSection>

    <AppSettingsSection :title="$t('settings.audio.eq.title')">
      <template #action>
        <AppSelect
          class="audio-settings__preset"
          :model-value="activePreset"
          :options="
            presetIds.map((value) => ({
              value,
              label: $t(`settings.audio.eq.presets.${value}`)
            }))
          "
          @update:model-value="selectPreset" />
      </template>

      <div class="audio-settings__bands">
        <div v-for="(band, index) in bands" :key="band" class="audio-settings__band">
          <span class="audio-settings__level" aria-hidden="true">
            {{ formatBandLevel(index) }}
          </span>
          <div class="audio-settings__column">
            <div
              class="audio-settings__fill"
              :style="{ height: `${((getBandLevel(index) + 12) / 24) * 100}%` }" />
            <input
              type="range"
              min="-12"
              max="12"
              step="0.5"
              :value="getBandLevel(index)"
              class="audio-settings__input"
              :aria-label="`${band} Hz`"
              :aria-valuetext="`${formatBandLevel(index)} dB`"
              @input="setBand(index, $event)" />
          </div>
          <span class="audio-settings__label" aria-hidden="true">{{ band }}</span>
        </div>
      </div>
    </AppSettingsSection>

    <AppSettingsSection :title="$t('settings.audio.effects')">
      <AppSettingsItem
        :title="$t('settings.audio.bassBoost.title')"
        :description="$t('settings.audio.bassBoost.description')">
        <AppToggle
          :model-value="playerStore.bassBoostEnabled"
          @update:model-value="onBassBoostToggle" />
      </AppSettingsItem>
      <AppSettingsItem
        :title="$t('settings.audio.stereoWidener.title')"
        :description="$t('settings.audio.stereoWidener.description')">
        <AppToggle
          :model-value="playerStore.isStereoWidener"
          @update:model-value="onWidenerToggle" />
      </AppSettingsItem>
      <AppSettingsItem
        :title="$t('settings.audio.spatialAudio.title')"
        :description="$t('settings.audio.spatialAudio.description')">
        <AppToggle
          :model-value="playerStore.isSpatialAudio"
          @update:model-value="onSpatialToggle" />
      </AppSettingsItem>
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
        :title="$t('settings.audio.reverb.title')"
        :description="$t('settings.audio.reverb.description')">
        <AppSelect
          :model-value="playerStore.reverbPreset"
          :options="
            reverbPresets.map((value) => ({
              value,
              label: $t(`settings.audio.reverb.presets.${value}`)
            }))
          "
          @update:model-value="onReverbChange" />
      </AppSettingsItem>
    </AppSettingsSection>

    <AppSettingsSection :title="$t('settings.audio.speed.title')">
      <AppSettingsItem :title="$t('settings.audio.speed.label')">
        <div class="audio-settings__speed">
          <button
            v-if="playerStore.playbackSpeed !== 1"
            type="button"
            class="audio-settings__reset"
            @click="resetSpeed">
            {{ $t('settings.audio.speed.reset') }}
          </button>
          <input
            type="range"
            min="0.5"
            max="2.0"
            step="0.05"
            :value="playerStore.playbackSpeed"
            class="speed-slider"
            :style="{ '--speed-progress': `${((playerStore.playbackSpeed - 0.5) / 1.5) * 100}%` }"
            :aria-label="$t('settings.audio.speed.label')"
            @input="onSpeedSliderChange" />
          <span class="audio-settings__speed-value">
            {{ speedLabel }}
          </span>
        </div>
      </AppSettingsItem>
      <AppSettingsItem
        :title="$t('settings.audio.speed.preservePitch')"
        :description="$t('settings.audio.speed.preservePitchDescription')">
        <AppToggle
          v-model="playerStore.preservesPitch"
          :disabled="playerStore.playbackSpeed === 1" />
      </AppSettingsItem>
    </AppSettingsSection>
  </div>
</template>

<style lang="scss" scoped>
.audio-settings {
  display: flex;
  flex-direction: column;
  gap: var(--space-10);

  &__preset {
    min-width: 9.5rem;
  }

  &__output {
    width: min(18rem, 70vw);
  }

  &__bands {
    display: grid;
    grid-template-columns: repeat(10, minmax(0, 1fr));
    gap: var(--space-2);
    margin-top: var(--space-4);
  }

  &__band {
    display: grid;
    gap: var(--space-2);
    text-align: center;
  }

  &__level,
  &__label {
    color: var(--color-text-secondary);
    font-size: var(--text-xs);
    font-variant-numeric: tabular-nums;
  }

  &__column {
    position: relative;
    height: 210px;
    overflow: hidden;
    border-radius: var(--radius-md);
    background: var(--color-surface-hover);

    &:hover {
      background: var(--color-surface-raised);
    }

    &:has(:focus-visible) {
      outline: 2px solid var(--color-text-primary);
      outline-offset: 2px;
    }
  }

  &__fill {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    min-height: 4px;
    border-radius: inherit;
    background: var(--color-primary);
  }

  &__input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    appearance: none;
    writing-mode: vertical-lr;
    direction: rtl;
    cursor: ns-resize;
    touch-action: pan-x;

    &::-webkit-slider-thumb {
      appearance: none;
      width: 100%;
      height: 2px;
    }

    &::-moz-range-thumb {
      width: 100%;
      height: 2px;
      border: 0;
    }
  }

  &__speed {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 32px;
  }

  &__speed-value {
    min-width: 3.25rem;
    font-weight: var(--font-weight-medium);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  &__reset {
    min-height: 32px;
    padding: 0 var(--space-3);
    border: 0;
    border-radius: var(--radius-control);
    background: var(--color-surface-hover);
    color: var(--color-text-primary);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;

    &:hover {
      background: var(--color-surface-raised);
    }
  }
}

.speed-slider {
  -webkit-appearance: none;
  appearance: none;
  width: 150px;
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
    margin-top: -5px;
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
</style>
