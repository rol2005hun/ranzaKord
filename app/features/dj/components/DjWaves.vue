<script setup lang="ts">
import { getDeckPosition } from '../utils/djEngine';
import { drawWave } from '../utils/drawWave';

import type { DeckColors, DeckId } from '../types/dj.types';

interface Props {
  colors: Record<DeckId, DeckColors>;
}

const props = defineProps<Props>();

const DECKS: DeckId[] = ['a', 'b'];
const CALM_REDRAW_MS = 500;

const store = useDjStore();
const themeStore = useThemeStore();
const motion = usePreferredReducedMotion();
const rootRef = ref<HTMLElement | null>(null);
const canvases = useTemplateRef<HTMLCanvasElement[]>('canvases');
const { width, height } = useElementSize(rootRef);

let needsRedraw = true;
let detail = '';
let grid = '';
let drawnAt = 0;
const drawnPositions: Record<DeckId, number> = { a: -1, b: -1 };

function readThemeColors(): void {
  if (!rootRef.value) return;
  const style = getComputedStyle(rootRef.value);
  detail = style.getPropertyValue('--color-text-primary').trim();
  grid = style.getPropertyValue('--color-border-hover').trim();
  needsRedraw = true;
}

useRafFn(({ timestamp }) => {
  const isCalm = motion.value === 'reduce';
  if (!needsRedraw && isCalm && timestamp - drawnAt < CALM_REDRAW_MS) return;
  drawnAt = timestamp;
  DECKS.forEach((id, index) => {
    const canvas = canvases.value?.[index];
    const position = getDeckPosition(id);
    if (!canvas || (!needsRedraw && drawnPositions[id] === position)) return;
    drawnPositions[id] = position;
    const { features, duration } = store.decks[id];
    drawWave(canvas, store.waveforms[id], features, position, duration, {
      wave: props.colors[id].accent,
      detail,
      grid
    });
  });
  needsRedraw = false;
});

watch(
  [
    width,
    height,
    () => props.colors.a.accent,
    () => props.colors.b.accent,
    () => store.decks.a.status,
    () => store.decks.b.status
  ],
  () => {
    needsRedraw = true;
  }
);

watch([() => themeStore.themeId, () => themeStore.layoutId], readThemeColors, { flush: 'post' });

onMounted(readThemeColors);
</script>

<template>
  <div ref="rootRef" class="dj-waves" aria-hidden="true">
    <div
      v-for="id in DECKS"
      :key="id"
      class="dj-waves__lane"
      :style="{
        '--deck-accent': colors[id].accent,
        '--deck-on-accent': colors[id].onAccent
      }">
      <canvas ref="canvases" class="dj-waves__canvas" />
      <span class="dj-waves__tag">{{ id.toUpperCase() }}</span>
    </div>
    <span class="dj-waves__playhead" />
  </div>
</template>

<style scoped lang="scss">
.dj-waves {
  position: relative;
  display: grid;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
  border-radius: var(--radius-lg);

  &__lane {
    position: relative;
    height: var(--lane-height, 80px);
    background: var(--card-surface, var(--color-surface));
  }

  &__canvas {
    display: block;
    width: 100%;
    height: 100%;
  }

  &__tag {
    position: absolute;
    top: 6px;
    left: 6px;
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border-radius: min(var(--radius-md), 8px);
    background: var(--deck-accent);
    color: var(--deck-on-accent);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
  }

  &__playhead {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 2px;
    margin-left: -1px;
    background: var(--color-text-primary);
  }
}

[data-layout='cover'] .dj-waves {
  border-radius: var(--radius-xl);
}
</style>
