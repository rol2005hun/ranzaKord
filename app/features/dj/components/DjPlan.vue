<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { Track } from '@/features/player/types/player.types';

interface Props {
  disabled?: boolean;
}

withDefaults(defineProps<Props>(), { disabled: false });

const emit = defineEmits<{
  pick: [track: Track];
}>();

const ROW_HEIGHT = 48;

const { n } = useI18n({ useScope: 'global' });
const library = useDjLibraryStore();
const listRef = ref<HTMLElement | null>(null);
const draggedId = ref('');

function startDrag(event: PointerEvent, videoId: string): void {
  if (event.button !== 0) return;
  draggedId.value = videoId;
}

function stopDrag(): void {
  draggedId.value = '';
}

useEventListener('pointermove', ({ clientY }: PointerEvent) => {
  const list = listRef.value;
  if (!draggedId.value || !list) return;
  const offset = clientY - list.getBoundingClientRect().top + list.scrollTop;
  library.movePlanned(draggedId.value, Math.floor(offset / ROW_HEIGHT));
});
useEventListener(['pointerup', 'pointercancel', 'blur'], stopDrag);

async function moveByKey(event: KeyboardEvent, videoId: string, index: number): Promise<void> {
  const handle = event.currentTarget;
  library.movePlanned(videoId, index);
  await nextTick();
  if (handle instanceof HTMLElement) handle.focus();
}
</script>

<template>
  <section class="dj-plan" :aria-label="$t('dj.plan.title')">
    <header class="dj-plan__header">
      <h3 class="dj-plan__title">{{ $t('dj.plan.title') }}</h3>
      <button type="button" class="dj-plan__clear" @click="library.clearPlanned()">
        {{ $t('dj.plan.clear') }}
      </button>
    </header>
    <ol ref="listRef" class="dj-plan__list">
      <li
        v-for="(track, index) in library.plannedTracks"
        :key="track.videoId"
        class="dj-plan__item"
        :class="{ 'dj-plan__item--dragged': draggedId === track.videoId }"
        :style="{ height: `${ROW_HEIGHT}px` }">
        <button
          type="button"
          class="dj-plan__handle"
          :aria-label="$t('dj.plan.move', { title: track.title })"
          data-has-app-tooltip
          @pointerdown.prevent="startDrag($event, track.videoId)"
          @keydown.up.prevent="moveByKey($event, track.videoId, index - 1)"
          @keydown.down.prevent="moveByKey($event, track.videoId, index + 1)">
          <AppIcon name="ph:dots-six-vertical" />
        </button>
        <span class="dj-plan__number">{{ n(index + 1) }}</span>
        <div
          class="dj-plan__track"
          :class="{ 'dj-plan__track--disabled': disabled }"
          @click="!disabled && emit('pick', track)">
          <button
            type="button"
            class="dj-plan__load"
            :aria-label="$t('dj.plan.load', { title: track.title })"
            :disabled="disabled"
            @click.stop="emit('pick', track)">
            <AppCoverImage
              class="dj-plan__cover"
              :src="resizeImageUrl(track.thumbnailUrl, IMAGE_SIZE.thumb)" />
          </button>
          <div class="dj-plan__names">
            <AppSongLink :track="track" class="dj-plan__name" />
            <AppTrackArtists :track="track" class="dj-plan__artist" />
          </div>
        </div>
        <button
          type="button"
          class="dj-plan__handle dj-plan__remove"
          :aria-label="$t('dj.plan.remove', { title: track.title })"
          :data-tooltip="$t('dj.plan.removeHint')"
          @click="library.removePlanned(track.videoId)">
          <AppIcon name="ph:x" />
        </button>
      </li>
    </ol>
  </section>
</template>

<style scoped lang="scss">
.dj-plan {
  margin-bottom: var(--space-4);

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-1);
  }

  &__title {
    margin: 0;
    font-size: 0.9375rem;
  }

  &__clear {
    padding: 4px;
    border: 0;
    background: none;
    color: var(--color-text-secondary);
    font: inherit;
    font-size: 0.8125rem;
    cursor: pointer;

    &:hover {
      color: var(--color-text-primary);
    }
  }

  &__list {
    max-height: 216px;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    list-style: none;
  }

  &__item {
    display: flex;
    align-items: center;
    box-sizing: border-box;
    border-radius: var(--radius-md);

    &--dragged {
      background: var(--color-surface-raised);
    }
  }

  &__handle {
    display: grid;
    flex: none;
    place-items: center;
    width: 32px;
    height: 40px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    color: var(--color-text-secondary);
    font-size: 1.125rem;
    cursor: grab;
    touch-action: none;

    &:hover {
      color: var(--color-text-primary);
    }

    &:focus-visible {
      outline: 2px solid var(--color-border-focus);
      outline-offset: -2px;
    }
  }

  &__item--dragged &__handle {
    cursor: grabbing;
  }

  &__remove {
    font-size: 1rem;
    cursor: pointer;
  }

  &__number {
    flex: none;
    min-width: 20px;
    color: var(--color-text-secondary);
    font-size: 0.8125rem;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }

  &__track {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    height: 100%;
    padding: 4px var(--space-2);
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    color: var(--color-text-primary);
    font: inherit;
    text-align: left;
    cursor: pointer;

    &:hover:not(.dj-plan__track--disabled) {
      background: var(--color-surface-hover);
    }

    &--disabled {
      cursor: default;
    }
  }

  &__load {
    flex: none;
    padding: 0;
    border: 0;
    border-radius: var(--radius-sm);
    background: none;
    cursor: inherit;

    &:focus-visible {
      outline: 2px solid var(--color-border-focus);
      outline-offset: 2px;
    }

    &:disabled {
      cursor: default;
    }
  }

  &__cover {
    flex: none;
    width: 36px;
    height: 36px;
    border-radius: var(--radius-sm);
  }

  &__names {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  &__name,
  &__artist {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__name {
    font-size: 0.9375rem;
    font-weight: var(--font-weight-medium);
  }

  &__artist {
    color: var(--color-text-secondary);
    font-size: 0.8125rem;
  }
}
</style>
