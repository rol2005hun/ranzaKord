<script setup lang="ts">
import { getDeckLevel } from '../utils/djEngine';

import type { DeckColors, DeckId, DjMode, KnobId } from '../types/dj.types';

import DjKnob from './DjKnob.vue';
import DjRange from './DjRange.vue';

interface Props {
  mode: DjMode;
  selected: DeckId;
  colors: Record<DeckId, DeckColors>;
}

const props = defineProps<Props>();

const DECKS: DeckId[] = ['a', 'b'];
const KNOBS: KnobId[] = ['high', 'mid', 'low', 'filter'];
const METER_FALL = 0.04;

const store = useDjStore();
const hands = useDjHandsStore();
const dj = useDjControls();
const meters = useTemplateRef<HTMLElement[]>('meters');
const levels: Record<DeckId, number> = { a: 0, b: 0 };

const knobs = computed(() => (props.mode === 'landscape' ? KNOBS.slice(0, 3) : KNOBS));

useRafFn(() => {
  DECKS.forEach((id, index) => {
    const meter = meters.value?.[index];
    if (!meter) return;
    levels[id] = Math.max(getDeckLevel(id), levels[id] - METER_FALL, 0);
    meter.style.transform = `scaleY(${levels[id].toFixed(3)})`;
  });
});

function getDeckStyle(id: DeckId): Record<string, string> {
  return { '--deck-accent': props.colors[id].accent };
}
</script>

<template>
  <section class="dj-mixer" :class="`dj-mixer--${mode}`" :aria-label="$t('dj.mixer.title')">
    <div v-if="mode === 'phone'" class="dj-mixer__row" :style="getDeckStyle(selected)">
      <div v-for="knob in knobs" :key="knob" class="dj-mixer__labelled">
        <DjKnob
          v-bind="hands.getHand(`${selected}-${knob}`)"
          :model-value="store.decks[selected].knobs[knob]"
          :label="
            $t('dj.mixer.knob', {
              name: $t(`dj.mixer.${knob}`),
              deck: selected.toUpperCase()
            })
          "
          @update:model-value="dj.setKnob(selected, knob, $event)" />
        <span class="dj-mixer__label" aria-hidden="true">{{ $t(`dj.mixer.${knob}`) }}</span>
      </div>
    </div>
    <div v-else class="dj-mixer__knobs">
      <template v-for="knob in knobs" :key="knob">
        <template v-for="id in DECKS" :key="id">
          <span v-if="id === 'b'" class="dj-mixer__label" aria-hidden="true">
            {{ $t(`dj.mixer.${knob}`) }}
          </span>
          <DjKnob
            v-bind="hands.getHand(`${id}-${knob}`)"
            :style="getDeckStyle(id)"
            :model-value="store.decks[id].knobs[knob]"
            :label="$t('dj.mixer.knob', { name: $t(`dj.mixer.${knob}`), deck: id.toUpperCase() })"
            @update:model-value="dj.setKnob(id, knob, $event)" />
        </template>
      </template>
    </div>

    <div v-if="mode === 'full'" class="dj-mixer__channels">
      <div
        v-for="id in DECKS"
        :key="id"
        class="dj-mixer__channel"
        :class="`dj-mixer__channel--${id}`"
        :style="getDeckStyle(id)">
        <DjRange
          is-vertical
          v-bind="hands.getHand(`${id}-volume`)"
          :model-value="store.decks[id].volume"
          :label="$t('dj.mixer.volume', { deck: id.toUpperCase() })"
          :value-text="`${Math.round(store.decks[id].volume * 100)}%`"
          @update:model-value="dj.setVolume(id, $event)" />
        <span class="dj-mixer__meter" aria-hidden="true">
          <i ref="meters" class="dj-mixer__level" />
        </span>
      </div>
    </div>

    <div class="dj-mixer__crossfade">
      <b :style="{ color: colors.a.accent }" aria-hidden="true">A</b>
      <DjRange
        v-bind="hands.getHand('crossfade')"
        :model-value="store.crossfade"
        :neutral="0.5"
        :label="$t('dj.mixer.crossfade')"
        :value-text="`${Math.round(store.crossfade * 100)}%`"
        @update:model-value="dj.moveCrossfade" />
      <b :style="{ color: colors.b.accent }" aria-hidden="true">B</b>
    </div>
  </section>
</template>

<style scoped lang="scss">
.dj-mixer {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  box-sizing: border-box;
  min-width: 0;

  &__knobs {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: 14px var(--space-2);
    align-items: center;
    text-align: center;
  }

  &__row {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-2);
  }

  &__labelled {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
  }

  &__label {
    color: var(--color-text-secondary);
    font-size: 0.8125rem;
  }

  &__channels {
    display: flex;
    flex: 1;
    justify-content: space-between;
    min-height: 180px;
  }

  &__channel {
    display: flex;
    gap: var(--space-8);
    padding-left: 6px;

    &--b {
      flex-direction: row-reverse;
      padding-right: 6px;
      padding-left: 0;
    }
  }

  &__meter {
    position: relative;
    width: 14px;
    overflow: hidden;
    border-radius: 4px;
    background: var(--color-surface-raised);
    mask-image: repeating-linear-gradient(to top, #000000 0 6px, transparent 6px 8px);
  }

  &__level {
    position: absolute;
    inset: 0;
    background: var(--deck-accent);
    transform: scaleY(0);
    transform-origin: bottom;
  }

  &__crossfade {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    font-size: var(--text-lg);
  }

  &--full {
    --knob-size: 46px;

    gap: var(--space-4);
  }

  &--full &__knobs {
    gap: 10px var(--space-2);
  }

  &--full &__channel {
    gap: var(--space-5);
  }

  &--landscape {
    --knob-size: 46px;

    justify-content: space-between;
    gap: var(--space-1);
  }

  &--landscape &__knobs {
    gap: 6px var(--space-2);
  }
}

[data-layout='cover'] .dj-mixer--full {
  padding: var(--space-4);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
}

[data-layout='studio'] .dj-mixer--full {
  padding: var(--space-4);
  border: solid var(--color-border);
  border-width: 0 1px;
}
</style>
