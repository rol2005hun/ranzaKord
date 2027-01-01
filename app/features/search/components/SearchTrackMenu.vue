<script setup lang="ts">
import { useAnchorPosition } from '@/composables/useAnchorPosition';

import type { Track } from '@/features/player/types/player.types';

interface Props {
  track: Track;
  anchor: HTMLElement | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const { t } = useI18n({ useScope: 'global' });
const player = usePlayer();
const playerStore = usePlayerStore();
const roomStore = useRoomStore();
const offlineStore = useOfflineStore();
const { isOffline } = useNetworkStatus();
const toast = useToast();
const isSheet = useMediaQuery('(max-width: 768px)');

const menuRef = ref<HTMLElement | null>(null);
const position = useAnchorPosition(menuRef, () => props.anchor, isSheet);

const canQueue = computed(
  () =>
    !roomStore.isInRoom &&
    playerStore.currentTrack !== null &&
    playerStore.currentTrack.videoId !== props.track.videoId
);
const isDownloaded = computed(() => offlineStore.isTrackDownloaded(props.track.videoId));
const isDownloading = computed(() => offlineStore.getStatus(props.track.videoId) === 'downloading');
const canDownload = computed(
  () => offlineStore.isSupported && (isDownloaded.value || !isOffline.value)
);
const artistPath = computed(() => {
  const artist = props.track.artistId || props.track.artist;
  return artist ? `/artist/${encodeURIComponent(artist)}` : '';
});

function close(): void {
  emit('close');
}

function addToQueue(isNext: boolean): void {
  playerStore.placeInQueue(props.track, isNext);
  toast.success(
    t(isNext ? 'search.menu.playsNext' : 'search.menu.queued', { title: props.track.title })
  );
  close();
}

function startRadio(): void {
  player.startRadio(props.track, t('player.radioOf', { title: props.track.title }));
  toast.info(t('player.radioStarted', { title: props.track.title }));
  close();
}

function toggleDownload(): void {
  const { track } = props;
  if (isDownloaded.value) void offlineStore.removeTrack(track.videoId);
  else void offlineStore.downloadTrack(track);
  close();
}

function openArtist(): void {
  close();
  void navigateTo(artistPath.value);
}

onClickOutside(menuRef, close, { ignore: props.anchor ? [props.anchor] : [] });
useEventListener('keydown', (event: KeyboardEvent) => {
  if (event.key === 'Escape') close();
});

onMounted(() => {
  void offlineStore.ensureReady();
  if (!(document.activeElement instanceof HTMLInputElement)) {
    menuRef.value?.focus({ preventScroll: true });
  }
});
</script>

<template>
  <Teleport to="body">
    <div v-if="isSheet" class="track-menu-backdrop" @click.stop="close" @mousedown.prevent></div>
    <div
      ref="menuRef"
      class="track-menu"
      :class="{ 'track-menu--sheet': isSheet }"
      role="dialog"
      tabindex="-1"
      :aria-label="$t('search.list.options')"
      :style="position"
      @click.stop
      @mousedown.prevent>
      <template v-if="canQueue">
        <button type="button" class="track-menu__row" @click="addToQueue(true)">
          <AppIcon name="ph:skip-forward" class="track-menu__icon" />
          {{ $t('search.menu.playNext') }}
        </button>
        <button type="button" class="track-menu__row" @click="addToQueue(false)">
          <AppIcon name="ph:queue" class="track-menu__icon" />
          {{ $t('search.menu.addToQueue') }}
        </button>
      </template>
      <button v-if="!roomStore.isInRoom" type="button" class="track-menu__row" @click="startRadio">
        <AppIcon name="ph:radio" class="track-menu__icon" />
        {{ $t('player.startRadio') }}
      </button>
      <button v-if="artistPath" type="button" class="track-menu__row" @click="openArtist">
        <AppIcon name="ph:microphone-stage" class="track-menu__icon" />
        {{ $t('search.menu.openArtist') }}
      </button>
      <button
        v-if="canDownload"
        type="button"
        class="track-menu__row"
        :disabled="isDownloading"
        @click="toggleDownload">
        <AppIcon
          :name="isDownloaded ? 'ph:trash' : 'ph:arrow-circle-down'"
          class="track-menu__icon" />
        {{
          $t(
            isDownloading
              ? 'offline.downloading'
              : isDownloaded
                ? 'offline.delete'
                : 'offline.download'
          )
        }}
      </button>
    </div>
  </Teleport>
</template>

<style scoped lang="scss">
.track-menu-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9998;
  background: rgb(0 0 0 / 60%);
}

.track-menu {
  position: fixed;
  z-index: 9999;
  box-sizing: border-box;
  width: 250px;
  padding: var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-lg);
  outline: none;

  &--sheet {
    inset: auto 0 0;
    width: 100%;
    padding: var(--space-3) var(--space-3) calc(var(--space-3) + env(safe-area-inset-bottom, 0px));
    border-width: 1px 0 0;
    border-radius: var(--radius-xl) var(--radius-xl) 0 0;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    box-sizing: border-box;
    width: 100%;
    min-height: 44px;
    padding: 0 var(--space-3);
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    color: var(--color-text-primary);
    font: inherit;
    font-size: var(--text-sm);
    text-align: left;
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover);
    }

    &:disabled {
      opacity: 0.5;
      cursor: default;
    }
  }

  &__icon {
    flex-shrink: 0;
    font-size: 1.375rem;
  }
}
</style>
