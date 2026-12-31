<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { QueueOrderOption } from '../types/queue.types';

const playerStore = usePlayerStore();
const player = usePlayer();
const { t } = useI18n({ useScope: 'global' });

const orderOptions = computed<QueueOrderOption[]>(() => [
  { label: t('player.orderSequential'), value: 'sequential', icon: 'ph:arrow-right' },
  { label: t('player.orderRandom'), value: 'random', icon: 'ph:shuffle' },
  { label: t('player.orderReverse'), value: 'reverse', icon: 'ph:arrow-u-up-left' }
]);

const orderIndex = computed(() =>
  orderOptions.value.findIndex(({ value }) => value === playerStore.playbackOrder)
);
const currentOrder = computed(() => orderOptions.value[orderIndex.value]);

function selectNextOrder(): void {
  const next = orderOptions.value[(orderIndex.value + 1) % orderOptions.value.length];
  if (next) playerStore.playbackOrder = next.value;
}

function formatDuration(seconds: number): string {
  if (!seconds) return '';
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

const dragIndex = ref<number | null>(null);
const dragOverIndex = ref<number | null>(null);

function handleDragStart(event: DragEvent, index: number) {
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.dropEffect = 'move';
    event.dataTransfer.setData('text/plain', index.toString());
  }
  dragIndex.value = index;
}

function handleDragEnter(event: DragEvent, index: number) {
  event.preventDefault();
  dragOverIndex.value = index;
}

function handleDragOver(event: DragEvent, index: number) {
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }
  dragOverIndex.value = index;
}

function handleDragEnd() {
  dragIndex.value = null;
  dragOverIndex.value = null;
}

function handleDrop(event: DragEvent, toIndex: number) {
  event.preventDefault();
  const fromIndex = dragIndex.value;

  if (fromIndex !== null && fromIndex !== toIndex) {
    playerStore.reorderQueue(fromIndex, toIndex);
  }

  dragIndex.value = null;
  dragOverIndex.value = null;
}

function playQueueTrack(index: number) {
  const track = playerStore.queue[index];
  if (track) {
    player.playTrack(track);
  }
}

const isHydrated = ref(false);
onMounted(() => {
  isHydrated.value = true;
});
</script>

<template>
  <div class="player-queue">
    <div class="player-queue__header">
      <h2 class="player-queue__title">{{ $t('player.queue') }}</h2>
      <div v-if="isHydrated" class="player-queue__tools">
        <button
          type="button"
          class="player-queue__tool"
          :class="{ 'player-queue__tool--active': playerStore.autoplayEnabled }"
          :aria-pressed="playerStore.autoplayEnabled"
          :aria-label="$t('player.autoplay')"
          :data-tooltip="$t('player.autoplay')"
          @click="playerStore.autoplayEnabled = !playerStore.autoplayEnabled">
          <AppIcon name="ph:infinity" />
        </button>
        <button
          v-if="currentOrder"
          type="button"
          class="player-queue__tool"
          :aria-label="$t('player.playbackOrder', { order: currentOrder.label })"
          :data-tooltip="currentOrder.label"
          @click="selectNextOrder">
          <AppIcon :name="currentOrder.icon" />
        </button>
        <button
          v-if="playerStore.queue.length > 0"
          type="button"
          class="player-queue__tool player-queue__clear-btn"
          :aria-label="$t('player.clearQueue')"
          :data-tooltip="$t('player.clearQueue')"
          @click="playerStore.clearQueue()">
          <AppIcon name="ph:trash" />
        </button>
      </div>
    </div>

    <div v-if="!isHydrated" class="player-queue__list player-queue__list--skeleton">
      <div v-for="i in 20" :key="i" class="player-queue__item">
        <div class="player-queue__track-info">
          <div class="player-queue__track-thumb skeleton-box"></div>
          <div class="player-queue__track-text" style="gap: 4px">
            <div class="skeleton-box" style="width: 140px; height: 16px; max-width: 70%"></div>
            <div class="skeleton-box" style="width: 100px; height: 12px; max-width: 50%"></div>
          </div>
        </div>
      </div>
    </div>

    <div v-else-if="playerStore.queue.length === 0" class="player-queue__empty">
      <AppIcon name="ph:queue-duotone" class="player-queue__empty-icon" />
      <p class="player-queue__empty-text">{{ $t('player.queueEmpty') }}</p>
    </div>

    <ul v-else class="player-queue__list" @dragend="handleDragEnd">
      <template
        v-for="(track, index) in playerStore.visibleQueue"
        :key="track.queueId || track.videoId + '-' + (playerStore.visibleQueueStartIndex + index)">
        <li
          v-if="
            track.isRadio &&
            (playerStore.visibleQueueStartIndex + index === 0 ||
              !playerStore.queue[playerStore.visibleQueueStartIndex + index - 1]?.isRadio)
          "
          class="player-queue__radio-divider">
          <AppIcon name="ph:radio" class="player-queue__radio-divider-icon" />
          <span>{{ $t('player.radioSection') }}</span>
        </li>
        <li
          draggable="true"
          class="player-queue__item"
          :class="{
            'player-queue__item--dragging':
              dragIndex === playerStore.visibleQueueStartIndex + index,
            'player-queue__item--drag-over':
              dragOverIndex === playerStore.visibleQueueStartIndex + index,
            'player-queue__item--playing': playerStore.currentTrack?.queueId
              ? playerStore.currentTrack.queueId === track.queueId
              : playerStore.currentTrack?.videoId === track.videoId,
            'player-queue__item--radio': track.isRadio
          }"
          @dragstart="handleDragStart($event, playerStore.visibleQueueStartIndex + index)"
          @dragenter="handleDragEnter($event, playerStore.visibleQueueStartIndex + index)"
          @dragover="handleDragOver($event, playerStore.visibleQueueStartIndex + index)"
          @drop="handleDrop($event, playerStore.visibleQueueStartIndex + index)">
          <div
            class="player-queue__track-info"
            @click="playQueueTrack(playerStore.visibleQueueStartIndex + index)">
            <div class="player-queue__track-thumb">
              <img
                v-if="track.thumbnailUrl || track.videoId"
                :src="
                  resizeImageUrl(track.thumbnailUrl, IMAGE_SIZE.thumb) ||
                  `https://i.ytimg.com/vi/${track.videoId}/hqdefault.jpg`
                "
                :alt="track.title"
                :loading="index < 6 ? 'eager' : 'lazy'"
                decoding="async" />
              <div v-else class="player-queue__track-thumb-placeholder">
                <AppIcon name="ph:music-notes" />
              </div>
              <span
                v-if="
                  playerStore.currentTrack?.queueId
                    ? playerStore.currentTrack.queueId === track.queueId
                    : playerStore.currentTrack?.videoId === track.videoId
                "
                class="player-queue__playing-icon">
                <AppSpinner v-if="playerStore.isLoading" size="sm" />
                <AppPlayingIndicator v-else />
              </span>
            </div>

            <div class="player-queue__track-text">
              <span
                class="player-queue__track-title"
                :class="{
                  'player-queue__track-title--active': playerStore.currentTrack?.queueId
                    ? playerStore.currentTrack.queueId === track.queueId
                    : playerStore.currentTrack?.videoId === track.videoId
                }">
                {{ track.title }}
              </span>
              <AppTrackArtists :track="track" class="player-queue__track-artist" />
            </div>
          </div>

          <span class="player-queue__duration">{{ formatDuration(track.durationSeconds) }}</span>
          <button
            class="player-queue__remove-btn"
            :aria-label="$t('player.removeFromQueue')"
            :data-tooltip="$t('player.removeFromQueue')"
            @click.stop="playerStore.removeFromQueue(playerStore.visibleQueueStartIndex + index)">
            <AppIcon name="ph:x" />
          </button>
        </li>
      </template>
    </ul>
  </div>
</template>

<style scoped lang="scss">
.player-queue {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

.player-queue__header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-2) var(--space-1) var(--space-4);
}

.player-queue__tools {
  display: flex;
}

.player-queue__tool {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: var(--radius-full);
  background: transparent;
  color: var(--color-text-secondary);
  cursor: pointer;

  &:hover {
    background: var(--color-surface-hover);
    color: var(--color-text-primary);
  }

  &--active {
    color: var(--color-primary);
  }
}

.player-queue__title {
  font-size: 0.9375rem;
  color: var(--color-text-primary);
  margin: 0;
}

.player-queue__clear-btn:hover {
  color: var(--color-danger);
}

.player-queue__empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  padding: var(--space-8) var(--space-4);
  text-align: center;
  color: var(--color-text-secondary);
}

.player-queue__empty-icon {
  font-size: 3rem;
  opacity: 0.4;
}

.player-queue__empty-text {
  font-size: var(--text-sm);
  margin: 0;
}

.player-queue__list {
  flex: 1;
  overflow-y: auto;
  list-style: none;
  padding: 0 var(--space-2) var(--space-4);
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;

  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-thumb {
    background: var(--color-border);
    border-radius: var(--radius-full);
  }

  &--skeleton {
    overflow-y: hidden;
  }
}

.player-queue__item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2);
  border-radius: var(--radius-md);
  background: transparent;
  transition: background-color var(--transition-fast);

  &:hover {
    background: var(--color-surface-hover);

    .player-queue__remove-btn {
      display: flex;
    }

    .player-queue__duration {
      display: none;
    }
  }

  &:focus-within .player-queue__remove-btn {
    display: flex;
  }

  &--dragging {
    opacity: 0.4;
    background: var(--color-surface-hover);
  }

  &--drag-over {
    border-top: 2px solid var(--color-primary);
  }

  &--playing {
    .player-queue__track-title {
      color: color-mix(in srgb, var(--color-primary) 65%, var(--color-text-primary));
      font-weight: var(--font-weight-semibold);
    }
  }
}

.player-queue__playing-icon {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(0 0 0 / 0.55);
  color: #ffffff;
}

.player-queue__duration {
  flex-shrink: 0;
  color: var(--color-text-secondary);
  font-size: var(--text-xs);
  font-variant-numeric: tabular-nums;
}

.player-queue__track-info {
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  cursor: pointer;
}

.player-queue__track-thumb {
  position: relative;
  width: 38px;
  height: 38px;
  border-radius: var(--radius-sm);
  overflow: hidden;
  flex-shrink: 0;
  background: var(--color-surface-hover);

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
}

.player-queue__track-thumb-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-secondary);
  font-size: 1.25rem;
}

.player-queue__track-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.player-queue__track-title {
  font-size: var(--text-sm);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  &--active {
    color: color-mix(in srgb, var(--color-primary) 65%, var(--color-text-primary));
    font-weight: var(--font-weight-semibold);
  }
}

.player-queue__track-artist {
  font-size: var(--text-xs);
  color: color-mix(in srgb, var(--color-text-secondary) 85%, var(--color-text-primary));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.player-queue__remove-btn {
  display: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin: 0 calc(var(--space-2) * -1) 0 0;
  border-radius: var(--radius-full);
  background: transparent;
  color: var(--color-text-secondary);
  border: none;
  cursor: pointer;
  transition: all var(--transition-fast);

  &:hover {
    background: color-mix(in srgb, var(--color-danger) 10%, transparent);
    color: var(--color-danger);
  }
}

@media (hover: none) {
  .player-queue__remove-btn {
    display: flex;
  }
}

.skeleton-box {
  background: var(--color-surface-raised, #1a1a3a);
  border-radius: var(--radius-sm);
  animation: pulse 1.5s infinite ease-in-out;
}

@keyframes pulse {
  0% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
  100% {
    opacity: 1;
  }
}

.player-queue__radio-divider {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-2) var(--space-1);
  font-size: var(--text-xs);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-secondary);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  list-style: none;

  &::before {
    content: '';
    flex: 1;
    height: 1px;
    background: var(--color-border);
  }

  &::after {
    content: '';
    flex: 1;
    height: 1px;
    background: var(--color-border);
  }
}

.player-queue__radio-divider-icon {
  font-size: 0.85rem;
  flex-shrink: 0;
}

.player-queue__item--radio {
  border-left: 2px solid color-mix(in srgb, var(--color-primary) 25%, transparent);
  padding-left: calc(var(--space-2) - 2px);
}
</style>
