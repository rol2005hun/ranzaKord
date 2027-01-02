<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import { formatClock } from '../utils/formatClock';

import type { CueId, DeckId, DjMode } from '../types/dj.types';

import DjRange from './DjRange.vue';
import DjTurntable from './DjTurntable.vue';
import AppSongLink from '@/components/shared/SongLink.vue';

interface Props {
  id: DeckId;
  mode: DjMode;
}

const props = defineProps<Props>();

const CUES: CueId[] = ['start', 'peak', 'calm', 'end'];
const LOOPS = [1, 2, 4, 8, 16];
const OVERVIEW_HEIGHT = 30;
const OVERVIEW_STEP = 3;

const { t, n } = useI18n({ useScope: 'global' });
const store = useDjStore();
const hands = useDjHandsStore();
const dj = useDjControls();

const deck = computed(() => store.decks[props.id]);
const letter = computed(() => props.id.toUpperCase());
const isReady = computed(() => deck.value.status === 'ready');
const bpm = computed(() => {
  const value = dj.getLiveBpm(props.id);
  return value
    ? n(value, { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false })
    : '–';
});
const statusText = computed(() => {
  const { status, progress } = deck.value;
  if (status === 'error') return t('dj.deck.failed');
  if (status !== 'loading') return '';
  return progress < 95 ? t('dj.deck.loading', { percent: progress }) : t('dj.deck.analyzing');
});
const share = computed(() =>
  deck.value.duration > 0 ? deck.value.position / deck.value.duration : 0
);
const overviewPath = computed(() =>
  deck.value.overview
    .map((level, index) => {
      const size = level * (OVERVIEW_HEIGHT / 2);
      const x = index * OVERVIEW_STEP + OVERVIEW_STEP / 2;
      return `M${x} ${(OVERVIEW_HEIGHT / 2 - size).toFixed(1)}v${(size * 2).toFixed(1)}`;
    })
    .join('')
);
</script>

<template>
  <section
    class="dj-deck"
    :class="`dj-deck--${mode}`"
    :aria-label="$t('dj.deck.name', { deck: letter })">
    <header v-if="mode === 'full'" class="dj-deck__header">
      <AppCoverImage
        class="dj-deck__cover"
        :src="resizeImageUrl(deck.track?.thumbnailUrl, IMAGE_SIZE.thumb)">
        <AppIcon name="ph:music-note" />
      </AppCoverImage>
      <div class="dj-deck__info">
        <p class="dj-deck__title">
          <AppSongLink v-if="deck.track" :video-id="deck.track.videoId" :title="deck.track.title" />
          <template v-else>{{ $t('dj.deck.empty') }}</template>
        </p>
        <p class="dj-deck__muted" role="status">
          <AppTrackArtists v-if="deck.track && !statusText" :track="deck.track" />
          <template v-else>{{ statusText || $t('dj.deck.emptyHint') }}</template>
        </p>
      </div>
      <div class="dj-deck__tempo">
        <span class="dj-deck__bpm">{{ bpm }}</span>
        <span class="dj-deck__muted">
          {{ $t('dj.deck.bpm') }}{{ deck.features?.key ? `, ${deck.features.key}` : '' }}
        </span>
      </div>
    </header>

    <div v-if="mode !== 'landscape'" class="dj-deck__timeline">
      <div class="dj-deck__overview" v-bind="hands.getHand(`${id}-position`)">
        <svg viewBox="0 0 300 30" preserveAspectRatio="none" aria-hidden="true">
          <path class="dj-deck__wave" :d="overviewPath" />
          <path
            class="dj-deck__wave dj-deck__wave--played"
            :d="overviewPath"
            :style="{ clipPath: `inset(0 ${(1 - share) * 100}% 0 0)` }" />
        </svg>
        <DjRange
          is-hidden
          :model-value="share"
          :step="0.001"
          :label="$t('dj.deck.position', { deck: letter })"
          :value-text="formatClock(deck.position)"
          @update:model-value="dj.seek(id, $event * deck.duration)" />
      </div>
      <div class="dj-deck__times">
        <span>{{ formatClock(deck.position) }}</span>
        <span>-{{ formatClock(deck.duration - deck.position) }}</span>
      </div>
    </div>

    <div class="dj-deck__player">
      <span
        v-if="mode === 'full'"
        class="dj-deck__letter"
        v-bind="hands.getHand(`${id}-deck`)"
        aria-hidden="true">
        {{ letter }}
      </span>
      <DjTurntable :id="id" class="dj-deck__turntable" />
    </div>

    <div v-if="mode === 'phone'" class="dj-deck__summary">
      <span>
        <span class="dj-deck__bpm">{{ bpm }}</span>
        <span class="dj-deck__muted">
          {{ $t('dj.deck.bpm') }}{{ deck.features?.key ? `, ${deck.features.key}` : '' }}
        </span>
      </span>
      <span class="dj-deck__muted" role="status">{{ statusText }}</span>
    </div>

    <div class="dj-deck__transport">
      <button type="button" class="dj-deck__button" :disabled="!isReady" @click="dj.cue(id)">
        {{ $t('dj.deck.cue') }}
      </button>
      <button
        type="button"
        class="dj-deck__play"
        v-bind="hands.getHand(`${id}-play`)"
        :disabled="!isReady"
        :aria-label="$t(deck.isPlaying ? 'dj.deck.pause' : 'dj.deck.play', { deck: letter })"
        @click="dj.toggle(id)">
        <AppSpinner v-if="deck.status === 'loading'" />
        <AppIcon v-else :name="deck.isPlaying ? 'ph:pause-fill' : 'ph:play-fill'" />
      </button>
      <button
        type="button"
        class="dj-deck__button"
        :class="{ 'dj-deck__button--on': deck.isSynced }"
        v-bind="hands.getHand(`${id}-sync`)"
        :disabled="!isReady"
        :aria-pressed="deck.isSynced"
        @click="dj.toggleSync(id)">
        {{ $t('dj.deck.sync') }}
      </button>
    </div>

    <template v-if="mode !== 'landscape'">
      <div class="dj-deck__cues">
        <button
          v-for="cue in CUES"
          :key="cue"
          type="button"
          class="dj-deck__button dj-deck__button--tall"
          :disabled="!isReady"
          @click="dj.goToCue(id, cue)">
          {{ $t(`dj.cues.${cue}`) }}
          <span class="dj-deck__muted">{{ deck.cues ? formatClock(deck.cues[cue]) : '–' }}</span>
        </button>
      </div>
      <div
        class="dj-deck__loops"
        v-bind="hands.getHand(`${id}-loop`)"
        role="group"
        :aria-label="$t('dj.deck.loop')">
        <span class="dj-deck__muted">{{ $t('dj.deck.loop') }}</span>
        <button
          v-for="beats in LOOPS"
          :key="beats"
          type="button"
          class="dj-deck__button"
          :class="{ 'dj-deck__button--filled': deck.loopBeats === beats }"
          :disabled="!isReady"
          :aria-pressed="deck.loopBeats === beats"
          :aria-label="$t('dj.deck.loopBeats', { count: beats })"
          @click="dj.toggleLoop(id, beats)">
          {{ beats }}
        </button>
      </div>
    </template>
  </section>
</template>

<style scoped lang="scss">
.dj-deck {
  --deck-strong: var(--deck-accent);
  --deck-on-strong: var(--deck-on-accent);
  --deck-muted: var(--color-text-secondary);
  --deck-button: var(--color-surface-raised);
  --deck-button-hover: var(--color-border-hover);

  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  box-sizing: border-box;

  &__header {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  &__player {
    position: relative;
  }

  &__letter {
    position: absolute;
    top: 0;
    left: 0;
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: min(var(--radius-md), 12px);
    background: var(--deck-strong);
    color: var(--deck-on-strong);
    font-size: var(--text-xl);
    font-weight: var(--font-weight-semibold);
  }

  &__cover {
    --cover-fallback-bg: var(--deck-button);
    --cover-fallback-color: var(--deck-muted);

    flex: none;
    width: 40px;
    height: 40px;
    border-radius: min(var(--radius-md), 12px);
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    overflow: hidden;
    font-size: var(--text-lg);
    font-weight: var(--font-weight-semibold);
    line-height: 1.3;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__muted {
    margin: 0;
    overflow: hidden;
    color: var(--deck-muted);
    font-size: 0.8125rem;
    font-weight: var(--font-weight-normal);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__tempo {
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: flex-end;
  }

  &__bpm {
    font-size: 1.75rem;
    font-variant-numeric: tabular-nums;
    font-weight: var(--font-weight-heading);
    letter-spacing: -0.03em;
    line-height: 1.05;
  }

  &__summary {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
  }

  &__summary &__bpm {
    margin-right: var(--space-2);
  }

  &__overview {
    position: relative;
    height: 36px;

    svg {
      display: block;
      width: 100%;
      height: 100%;
    }

    &:has(:focus-visible) {
      outline: 2px solid var(--color-border-focus);
      outline-offset: 2px;
    }
  }

  &__wave {
    fill: none;
    stroke: var(--deck-track, var(--color-border-hover));
    stroke-width: 2;

    &--played {
      stroke: var(--deck-strong);
    }
  }

  &__times {
    display: flex;
    justify-content: space-between;
    color: var(--deck-muted);
    font-size: 0.8125rem;
    font-variant-numeric: tabular-nums;
  }

  &__transport {
    display: grid;
    grid-template-columns: 1fr 64px 1fr;
    gap: var(--space-3);
    align-items: center;
  }

  &__button {
    height: 44px;
    min-width: 0;
    padding: 0 var(--space-1);
    border: 0;
    border-radius: var(--radius-lg);
    background: var(--deck-button);
    color: inherit;
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    cursor: pointer;
    transition: background-color var(--transition-fast);

    &:hover:not(:disabled) {
      background: var(--deck-button-hover);
    }

    &:disabled {
      opacity: 0.45;
      cursor: default;
    }

    &--tall {
      height: 54px;

      span {
        display: block;
        font-variant-numeric: tabular-nums;
      }
    }

    &--on {
      background: none;
      box-shadow: inset 0 0 0 2px var(--deck-strong);
      color: var(--deck-strong);
    }

    &--filled,
    &--filled:hover:not(:disabled) {
      background: var(--deck-strong);
      color: var(--deck-on-strong);
    }
  }

  &__transport &__button {
    height: 48px;
    border-radius: var(--radius-control);
    font-size: var(--text-base);
    font-weight: var(--font-weight-semibold);
  }

  &__play {
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    border: 0;
    border-radius: var(--radius-play);
    background: var(--deck-strong);
    color: var(--deck-on-strong);
    font-size: 1.375rem;
    cursor: pointer;

    &:disabled {
      opacity: 0.45;
      cursor: default;
    }
  }

  &__cues {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-2);
  }

  &__loops {
    display: grid;
    grid-template-columns: auto repeat(5, minmax(0, 1fr));
    gap: var(--space-2);
    align-items: center;
  }

  &--full &__turntable {
    width: min(clamp(240px, (100vh - 690px) * 1.15, 460px), 100%);
    margin: 0 auto;
  }

  &--full &__overview {
    height: 28px;
  }

  &--full &__bpm {
    font-size: 1.5rem;
  }

  &--full &__button {
    height: 40px;
  }

  &--full &__button--tall {
    height: 48px;
  }

  &--full &__transport {
    grid-template-columns: 1fr 52px 1fr;
  }

  &--full &__play {
    width: 52px;
    height: 52px;
  }

  &--phone &__turntable {
    width: min(292px, 100%);
    margin: 0 auto;
  }

  &--landscape {
    justify-content: space-between;
    gap: var(--space-2);
  }

  &--landscape &__turntable {
    width: min(252px, 100%);
    margin: 0 auto;
  }

  &--landscape &__transport {
    grid-template-columns: 1fr 48px 1fr;
  }

  &--landscape &__play {
    width: 48px;
    height: 48px;
  }
}

[data-layout='cover'] .dj-deck:not(.dj-deck--landscape) {
  --deck-strong: #ffffff;
  --deck-on-strong: var(--deck-fill);
  --deck-muted: #ffffff;
  --deck-button: rgb(0 0 0 / 0.24);
  --deck-button-hover: rgb(0 0 0 / 0.4);
  --deck-track: rgb(255 255 255 / 0.4);
  --deck-plate: rgb(0 0 0 / 0.22);
  --deck-edge: rgb(255 255 255 / 0.22);
  --deck-dot: rgb(255 255 255 / 0.5);
  --deck-metal: #f0f0f0;
  --deck-metal-dark: #b4b4b4;
  --color-border-focus: #ffffff;

  padding: var(--space-4);
  border-radius: var(--radius-xl);
  background: var(--deck-fill);
  color: #ffffff;
}

[data-layout='studio'] .dj-deck--full {
  padding: var(--space-4);
}
</style>
