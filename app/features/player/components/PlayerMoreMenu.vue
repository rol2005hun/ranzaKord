<script setup lang="ts">
interface Props {
  placement?: 'top' | 'bottom';
  isFullscreen?: boolean;
  canMinimize?: boolean;
  canFullscreen?: boolean;
  canListenTogether?: boolean;
}

withDefaults(defineProps<Props>(), {
  placement: 'top',
  isFullscreen: false,
  canMinimize: false,
  canFullscreen: false,
  canListenTogether: false
});

const emit = defineEmits<{
  (e: 'fullscreen' | 'minimalist'): void;
}>();

const player = usePlayer();
const layoutStore = useLayoutStore();
const roomStore = useRoomStore();
const toast = useToast();
const { t } = useI18n({ useScope: 'global' });

const isOpen = ref(false);
const menuRef = ref<HTMLElement | null>(null);

function close(): void {
  isOpen.value = false;
}

function openMinimalist(): void {
  close();
  emit('minimalist');
}

function toggleFullscreen(): void {
  close();
  emit('fullscreen');
}

function openMiniPlayer(): void {
  close();
  layoutStore.toggleMiniPlayer();
}

function startRadio(): void {
  const track = player.currentTrack.value;
  close();
  if (!track) return;
  player.startRadio(track, t('player.radioOf', { title: track.title }));
  toast.info(t('player.radioStarted', { title: track.title }));
}

function openRoom(): void {
  close();
  roomStore.openEntry();
}

onClickOutside(menuRef, close);
</script>

<template>
  <div ref="menuRef" class="player-more" @keydown.esc="close">
    <button
      type="button"
      class="player-more__trigger"
      :class="{ 'player-more__trigger--open': isOpen }"
      :aria-label="$t('core.actions.more')"
      :aria-expanded="isOpen"
      @click="isOpen = !isOpen">
      <AppIcon name="ph:dots-three-bold" />
    </button>

    <div v-show="isOpen" class="player-more__panel" :class="`player-more__panel--${placement}`">
      <button type="button" class="player-more__row" @click="openMinimalist">
        <AppIcon name="ph:monitor-play" class="player-more__icon" />
        {{ $t('player.minimalistView') }}
      </button>
      <button
        type="button"
        class="player-more__row"
        :class="{ 'player-more__row--active': player.isKaraoke.value }"
        :aria-pressed="player.isKaraoke.value"
        @click="player.toggleKaraoke()">
        <AppIcon name="ph:magic-wand" class="player-more__icon" />
        {{ $t('player.karaokeMode') }}
      </button>
      <div class="player-more__row">
        <SleepTimerButton />
        {{ $t('player.sleepTimer') }}
      </div>
      <button
        v-if="player.currentTrack.value && !roomStore.isInRoom"
        type="button"
        class="player-more__row"
        @click="startRadio">
        <AppIcon name="ph:radio" class="player-more__icon" />
        {{ $t('player.startRadio') }}
      </button>
      <button v-if="canListenTogether" type="button" class="player-more__row" @click="openRoom">
        <AppIcon name="ph:users-three" class="player-more__icon" />
        {{ $t('rooms.title') }}
      </button>
      <button v-if="canMinimize" type="button" class="player-more__row" @click="openMiniPlayer">
        <AppIcon name="ph:picture-in-picture" class="player-more__icon" />
        {{ $t('core.miniPlayer') }}
      </button>
      <button v-if="canFullscreen" type="button" class="player-more__row" @click="toggleFullscreen">
        <AppIcon
          :name="isFullscreen ? 'ph:corners-in' : 'ph:corners-out'"
          class="player-more__icon" />
        {{ $t(isFullscreen ? 'player.exitFullscreen' : 'player.enterFullscreen') }}
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.player-more {
  position: relative;

  &__trigger {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-lg);
    background: none;
    color: var(--color-text-primary);
    font-size: 1.375rem;
    cursor: pointer;

    &:hover,
    &--open {
      background: var(--color-surface-hover);
    }
  }

  &__panel {
    position: absolute;
    right: 0;
    z-index: var(--z-dropdown);
    width: 270px;
    padding: var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-surface);
    box-shadow: var(--shadow-lg);

    &--top {
      bottom: calc(100% + var(--space-3));
    }

    &--bottom {
      top: calc(100% + var(--space-2));
    }
  }

  &__row {
    position: relative;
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

    &--active {
      color: var(--color-primary);
    }

    :deep(.sleep-timer),
    :deep(.tooltip-wrapper),
    :deep(.sleep-timer__btn) {
      position: static;
    }

    :deep(.sleep-timer__btn) {
      width: 1.375rem;
      height: 1.375rem;
      background: none;
      color: inherit;
      font-size: 1.375rem;

      &::before {
        content: '';
        position: absolute;
        inset: 0;
      }
    }
  }

  &__icon {
    flex-shrink: 0;
    font-size: 1.375rem;
  }
}
</style>
