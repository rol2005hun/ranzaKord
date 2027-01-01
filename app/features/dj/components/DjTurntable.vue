<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import { MAX_TEMPO } from '../utils/matching';
import { getDeckPosition } from '../utils/djEngine';

import type { DeckId } from '../types/dj.types';

import DjRange from './DjRange.vue';

interface Props {
  id: DeckId;
}

const props = defineProps<Props>();

const DEGREES_PER_SECOND = 200;
const ARM_START = 20;
const ARM_TRAVEL = 18;
const ARM_REST = 4;
const DOTS = Array.from({ length: 72 }, (_, index) => ({
  x: 200 + 184 * Math.cos((index * Math.PI) / 36),
  y: 200 + 184 * Math.sin((index * Math.PI) / 36)
}));
const GROOVES = Array.from({ length: 18 }, (_, index) => 82 + index * 5);

const { t, n } = useI18n({ useScope: 'global' });
const store = useDjStore();
const hands = useDjHandsStore();
const dj = useDjControls();
const clipId = useId();
const motion = usePreferredReducedMotion();
const platterRef = ref<SVGGElement | null>(null);

const deck = computed(() => store.decks[props.id]);
const cover = computed(() => resizeImageUrl(deck.value.track?.thumbnailUrl, IMAGE_SIZE.card));
const armAngle = computed(() => {
  const { status, duration, position } = deck.value;
  if (status !== 'ready' || duration <= 0) return ARM_REST;
  return ARM_START + (ARM_TRAVEL * position) / duration;
});
const tempoText = computed(() => {
  const value = Math.abs(deck.value.tempo) < 0.05 ? 0 : deck.value.tempo;
  const number = n(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `${value > 0 ? '+' : ''}${number}%`;
});

useRafFn(() => {
  if (!platterRef.value || motion.value === 'reduce') return;
  const angle = (getDeckPosition(props.id) * DEGREES_PER_SECOND) % 360;
  platterRef.value.style.transform = `rotate(${angle.toFixed(1)}deg)`;
});
</script>

<template>
  <div class="dj-turntable">
    <svg
      class="dj-turntable__art"
      :class="{ 'dj-turntable__art--ai': hands.aiControls.includes(`${id}-platter`) }"
      viewBox="0 0 460 400"
      aria-hidden="true">
      <defs>
        <clipPath :id="clipId"><circle cx="200" cy="200" r="72" /></clipPath>
      </defs>
      <circle class="dj-turntable__plate" cx="200" cy="200" r="194" />
      <g ref="platterRef" class="dj-turntable__platter">
        <circle
          v-for="dot in DOTS"
          :key="`${dot.x}-${dot.y}`"
          class="dj-turntable__dot"
          :cx="dot.x"
          :cy="dot.y"
          r="2" />
        <template v-if="deck.track">
          <circle cx="200" cy="200" r="174" fill="#0b0b0c" />
          <circle
            v-for="radius in GROOVES"
            :key="radius"
            class="dj-turntable__groove"
            cx="200"
            cy="200"
            :r="radius" />
          <path class="dj-turntable__mark" d="M200 30V76" />
          <circle class="dj-turntable__label" cx="200" cy="200" r="72" />
          <image
            v-if="cover"
            :href="cover"
            x="128"
            y="128"
            width="144"
            height="144"
            preserveAspectRatio="xMidYMid slice"
            :clip-path="`url(#${clipId})`" />
        </template>
        <circle v-else class="dj-turntable__mat" cx="200" cy="200" r="168" />
      </g>
      <g v-if="deck.track" fill="#ffffff" fill-opacity="0.07">
        <path d="M200 200 84 70a174 174 0 0 1 62-36z" />
        <path d="M200 200 316 330a174 174 0 0 1-62 36z" />
      </g>
      <circle cx="200" cy="200" r="7" fill="#d9d9d9" />
      <circle cx="200" cy="200" r="2.5" fill="#555555" />
      <circle class="dj-turntable__plate" cx="412" cy="70" r="36" />
      <g class="dj-turntable__arm" :style="{ transform: `rotate(${armAngle}deg)` }">
        <path class="dj-turntable__tube" d="M412 70V36" />
        <rect class="dj-turntable__head" x="400" y="20" width="24" height="24" rx="5" />
        <path class="dj-turntable__tube" d="M412 70V282" />
        <rect class="dj-turntable__head" x="402" y="274" width="20" height="36" rx="4" />
        <path class="dj-turntable__stripe" d="M407 284h10" />
      </g>
      <circle class="dj-turntable__head" cx="412" cy="70" r="15" />
      <circle class="dj-turntable__pivot" cx="412" cy="70" r="5" />
    </svg>

    <div class="dj-turntable__tempo">
      <DjRange
        v-bind="hands.getHand(`${id}-tempo`)"
        is-vertical
        :model-value="deck.tempo"
        :label="t('dj.deck.tempo', { deck: id.toUpperCase() })"
        :min="-MAX_TEMPO"
        :max="MAX_TEMPO"
        :step="0.1"
        :neutral="0"
        :value-text="tempoText"
        @update:model-value="dj.setTempo(id, $event)" />
      <span class="dj-turntable__tempo-value">{{ tempoText }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.dj-turntable {
  position: relative;

  &__art {
    display: block;
    width: 100%;
    height: auto;

    &--ai .dj-turntable__plate {
      stroke: var(--deck-accent);
      stroke-width: 6;
      filter: drop-shadow(0 0 8px var(--deck-accent));
    }
  }

  &__plate {
    fill: var(--deck-plate);
    stroke: var(--deck-edge);
    stroke-width: 2;
  }

  &__platter {
    transform-origin: 200px 200px;
  }

  &__dot {
    fill: var(--deck-dot);
  }

  &__mat {
    fill: none;
    stroke: var(--deck-edge);
    stroke-width: 2;
    stroke-dasharray: 2 10;
  }

  &__groove {
    fill: none;
    stroke: #ffffff;
    stroke-opacity: 0.12;
  }

  &__mark {
    stroke: var(--deck-accent);
    stroke-width: 5;
    stroke-linecap: round;
  }

  &__label {
    fill: var(--deck-accent);
  }

  &__arm {
    transform-origin: 412px 70px;
    transition: transform 0.4s ease;
  }

  &__tube {
    stroke: var(--deck-metal);
    stroke-width: 6;
    stroke-linecap: round;
  }

  &__head {
    fill: var(--deck-metal-dark);
  }

  &__pivot {
    fill: var(--deck-metal);
  }

  &__stripe {
    stroke: var(--deck-accent);
    stroke-width: 3;
  }

  &__tempo {
    position: absolute;
    right: 0;
    bottom: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    width: 48px;
    height: 50%;
  }

  &__tempo-value {
    font-size: 0.8125rem;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  @media (prefers-reduced-motion: reduce) {
    &__arm {
      transition: none;
    }
  }
}
</style>
