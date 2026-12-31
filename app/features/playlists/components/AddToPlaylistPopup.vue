<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { CSSProperties } from 'vue';
import type { PlaylistSummary, PlaylistTrack } from '../types/playlists.types';

interface Props {
  track: Omit<PlaylistTrack, 'addedAt'>;
  anchor: HTMLElement | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const EDGE_GAP = 16;
const ANCHOR_GAP = 8;

const { t } = useI18n({ useScope: 'global' });
const store = usePlaylistsStore();
const toast = useToast();
const isSheet = useMediaQuery('(max-width: 768px)');

const popupRef = ref<HTMLElement | null>(null);
const nameInputRef = ref<HTMLInputElement | null>(null);
const position = ref<CSSProperties>({ top: '0', left: '0', visibility: 'hidden' });
const processing = ref<string[]>([]);
const isNaming = ref(false);
const isCreating = ref(false);
const newName = ref('');

const allPlaylists = computed<PlaylistSummary[]>(() => [
  ...store.playlists,
  ...store.sharedPlaylists
]);

function updatePosition(): void {
  if (!popupRef.value || isSheet.value) return;

  const { offsetWidth: width, offsetHeight: height } = popupRef.value;
  const maxLeft = window.innerWidth - width - EDGE_GAP;
  const maxTop = window.innerHeight - height - EDGE_GAP;

  if (!props.anchor) {
    position.value = {
      top: `${(window.innerHeight - height) / 2}px`,
      left: `${(window.innerWidth - width) / 2}px`
    };
    return;
  }

  const rect = props.anchor.getBoundingClientRect();
  const below = rect.bottom + ANCHOR_GAP;
  const top = below > maxTop ? rect.top - height - ANCHOR_GAP : below;
  const left = rect.left + (rect.width - width) / 2;

  position.value = {
    top: `${Math.max(EDGE_GAP, top)}px`,
    left: `${Math.max(EDGE_GAP, Math.min(left, maxLeft))}px`
  };
}

async function startNaming(): Promise<void> {
  isNaming.value = true;
  await nextTick();
  nameInputRef.value?.focus();
}

function cancelNaming(): void {
  isNaming.value = false;
  newName.value = '';
  popupRef.value?.focus({ preventScroll: true });
}

function onEscape(): void {
  if (isNaming.value) {
    cancelNaming();
    return;
  }
  emit('close');
}

async function toggle(playlistId: string): Promise<void> {
  if (processing.value.includes(playlistId)) return;

  processing.value.push(playlistId);
  try {
    if (store.isTrackInPlaylist(playlistId, props.track.videoId)) {
      await store.removeTrack(playlistId, props.track.videoId);
      toast.success(t('playlists.removedSuccess'));
    } else {
      await store.addTrack(playlistId, props.track);
      toast.success(t('playlists.addedSuccess'));
    }
  } catch {
    toast.danger(t('playlists.addFailed'));
  } finally {
    processing.value = processing.value.filter((id) => id !== playlistId);
  }
}

async function createWithTrack(): Promise<void> {
  const name = newName.value.trim();
  if (!name || isCreating.value) return;

  isCreating.value = true;
  try {
    const created = await store.create({ name, description: '', imageUrl: '' });
    if (!created) {
      toast.danger(t('playlists.errors.create'));
      return;
    }
    cancelNaming();
    await toggle(created.id);
  } finally {
    isCreating.value = false;
  }
}

onClickOutside(popupRef, () => emit('close'), {
  ignore: props.anchor ? [props.anchor] : []
});
useResizeObserver(popupRef, updatePosition);
useEventListener('resize', updatePosition);

onMounted(async () => {
  await nextTick();
  updatePosition();
  popupRef.value?.focus({ preventScroll: true });
});
</script>

<template>
  <Teleport to="body">
    <div v-if="isSheet" class="add-playlist-backdrop" @click.stop="emit('close')"></div>
    <div
      ref="popupRef"
      class="add-playlist-popup"
      :class="{ 'add-playlist-popup--sheet': isSheet }"
      role="dialog"
      tabindex="-1"
      :aria-label="$t('playlists.addToPlaylist')"
      :style="isSheet ? undefined : position"
      @click.stop
      @keydown.esc.stop="onEscape">
      <div class="add-playlist-popup__header">
        <div class="add-playlist-popup__heading">
          <span class="add-playlist-popup__title">{{ $t('playlists.addToPlaylist') }}</span>
          <span class="add-playlist-popup__meta">{{ track.title }}</span>
        </div>
        <button
          type="button"
          class="add-playlist-popup__close"
          :aria-label="$t('core.actions.close')"
          @click="emit('close')">
          <AppIcon name="ph:x" />
        </button>
      </div>

      <form v-if="isNaming" class="add-playlist-popup__form" @submit.prevent="createWithTrack">
        <input
          ref="nameInputRef"
          v-model="newName"
          type="text"
          class="add-playlist-popup__input"
          :aria-label="$t('playlists.playlistName')"
          :placeholder="$t('playlists.playlistName')" />
        <button
          type="submit"
          class="add-playlist-popup__submit"
          :aria-label="$t('playlists.createPlaylist')"
          :disabled="!newName.trim() || isCreating">
          <AppSpinner v-if="isCreating" size="sm" />
          <AppIcon v-else name="ph:check-bold" />
        </button>
      </form>
      <button
        v-else
        type="button"
        class="add-playlist-popup__row add-playlist-popup__new"
        @click="startNaming">
        <span class="add-playlist-popup__cover">
          <AppIcon name="ph:plus" />
        </span>
        <span class="add-playlist-popup__name">{{ $t('playlists.newPlaylist') }}</span>
      </button>

      <p v-if="allPlaylists.length === 0" class="add-playlist-popup__empty">
        {{ $t('playlists.noPlaylists') }}
      </p>

      <ul v-else class="add-playlist-popup__list">
        <li v-for="p in allPlaylists" :key="p.id">
          <button
            type="button"
            class="add-playlist-popup__row add-playlist-popup__btn"
            :aria-pressed="store.isTrackInPlaylist(p.id, track.videoId)"
            @click="toggle(p.id)">
            <span class="add-playlist-popup__cover">
              <img
                v-if="p.imageUrl"
                v-skeleton
                :src="resizeImageUrl(p.imageUrl, IMAGE_SIZE.thumb)"
                alt=""
                class="add-playlist-popup__image"
                loading="lazy" />
              <AppIcon v-else name="ph:music-notes-fill" />
            </span>
            <span class="add-playlist-popup__info">
              <span class="add-playlist-popup__name">{{ p.name }}</span>
              <span class="add-playlist-popup__meta">
                {{ $t('playlists.trackCount', { count: p.trackCount }) }}
              </span>
            </span>
            <span class="add-playlist-popup__state">
              <AppSpinner v-if="processing.includes(p.id)" size="sm" />
              <AppIcon
                v-else-if="store.isTrackInPlaylist(p.id, track.videoId)"
                name="ph:check-circle-fill"
                class="add-playlist-popup__check" />
              <AppIcon v-else name="ph:plus-circle" />
            </span>
          </button>
        </li>
      </ul>
    </div>
  </Teleport>
</template>

<style scoped lang="scss">
.add-playlist-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9998;
  background: rgb(0 0 0 / 60%);
  animation: add-playlist-fade 0.2s ease-out;
}

.add-playlist-popup {
  position: fixed;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 320px;
  max-width: calc(100vw - 32px);
  max-height: min(420px, calc(100dvh - 32px));
  padding: var(--space-2);
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-lg);
  color: var(--color-text-primary);
  outline: none;

  &--sheet {
    inset: auto 0 0;
    width: 100%;
    max-width: none;
    max-height: 70dvh;
    padding: var(--space-3) var(--space-3) calc(var(--space-3) + env(safe-area-inset-bottom, 0px));
    border-width: 1px 0 0;
    border-radius: var(--radius-xl) var(--radius-xl) 0 0;
    animation: add-playlist-rise 0.25s ease-out;
  }

  &__header {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-shrink: 0;
    padding: 0 0 var(--space-1) var(--space-2);
  }

  &__heading,
  &__info {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__title {
    font-size: var(--text-base);
    font-weight: var(--font-weight-semibold);
  }

  &__name,
  &__meta {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__name {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
  }

  &__meta {
    color: var(--color-text-secondary);
    font-size: var(--text-xs);
  }

  &__close,
  &__submit {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    color: inherit;
    font-size: 1.125rem;
    cursor: pointer;
  }

  &__close:hover,
  &__row:hover {
    background: var(--color-surface-hover);
  }

  &__submit {
    background: var(--color-text-primary);
    color: var(--color-bg);

    &:disabled {
      opacity: 0.4;
      cursor: default;
    }
  }

  &__form {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    gap: var(--space-2);
    box-sizing: border-box;
    height: 56px;
    padding: 0 var(--space-2);
  }

  &__input {
    flex: 1;
    box-sizing: border-box;
    min-width: 0;
    height: 44px;
    padding: 0 var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-bg);
    color: inherit;
    font: inherit;
    font-size: 1rem;

    &::placeholder {
      color: var(--color-text-secondary);
    }

    &:focus-visible {
      border-color: var(--color-text-primary);
      outline: none;
    }
  }

  &__row {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    gap: var(--space-3);
    box-sizing: border-box;
    width: 100%;
    height: 56px;
    padding: 0 var(--space-2);
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  &__cover {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 40px;
    height: 40px;
    overflow: hidden;
    border-radius: var(--radius-md);
    background: var(--color-surface-hover);
    font-size: 1.125rem;
  }

  &__image {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &__state {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 24px;
    color: var(--color-text-secondary);
    font-size: 1.375rem;
  }

  &__check {
    color: var(--color-primary);
  }

  &__list {
    flex: 1;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    list-style: none;
    scrollbar-width: thin;
    scrollbar-color: var(--color-border) transparent;
  }

  &__empty {
    margin: 0;
    padding: var(--space-3) var(--space-2);
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }
}

@keyframes add-playlist-rise {
  from {
    transform: translateY(100%);
  }
}

@keyframes add-playlist-fade {
  from {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .add-playlist-backdrop,
  .add-playlist-popup--sheet {
    animation: none;
  }
}
</style>
