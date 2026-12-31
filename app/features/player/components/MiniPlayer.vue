<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

const player = usePlayer();
const layoutStore = useLayoutStore();
const themeStore = useThemeStore();
const { t } = useI18n();

const isPinned = ref(true);
const hasImageError = ref(false);

const track = computed(() => player.currentTrack.value);
const coverUrl = computed(() =>
  hasImageError.value ? undefined : track.value?.thumbnailUrl || undefined
);
const progress = computed(() =>
  player.durationSeconds.value
    ? Math.min(1, player.currentTimeSeconds.value / player.durationSeconds.value)
    : 0
);

const colorSource = computed(() =>
  layoutStore.isMiniPlayer &&
  themeStore.layoutId === 'cover' &&
  themeStore.accentId === 'neutral' &&
  !themeStore.hasDecorAccent
    ? coverUrl.value
    : undefined
);
const coverColor = useImageColor(colorSource);
const colorStyle = computed(() =>
  coverColor.value
    ? {
        '--hero-background': coverColor.value,
        '--hero-foreground': '#ffffff',
        '--hero-muted': '#ffffff',
        '--hero-button': '#ffffff',
        '--hero-button-foreground': coverColor.value
      }
    : undefined
);

watch(
  () => track.value?.thumbnailUrl,
  () => {
    hasImageError.value = false;
  }
);

watch(
  () => layoutStore.isMiniPlayer,
  (isMini) => {
    if (!import.meta.client) return;
    document.body.style.overflow = isMini ? 'hidden' : '';
    if (isMini) isPinned.value = true;
  },
  { immediate: true }
);

function formatTime(seconds: number): string {
  if (!seconds || !isFinite(seconds)) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${minutes}:${rest.toString().padStart(2, '0')}`;
}

function onMouseDown(event: MouseEvent): void {
  const target = event.target as HTMLElement;
  if (event.button !== 0 || event.detail !== 2 || target.closest('button, a, input')) return;
  event.preventDefault();
  event.stopPropagation();
  void layoutStore.toggleMiniPlayer();
}

function onArtistClick(event: MouseEvent): void {
  if ((event.target as HTMLElement).closest('a')) void layoutStore.toggleMiniPlayer();
}

function onSeek(event: Event): void {
  player.seek(parseFloat((event.target as HTMLInputElement).value));
}

async function togglePin(): Promise<void> {
  isPinned.value = !isPinned.value;
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    await getCurrentWindow().setAlwaysOnTop(isPinned.value);
  } catch {
    void 0;
  }
}

async function closeApp(): Promise<void> {
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    await getCurrentWindow().close();
  } catch {
    void 0;
  }
}
</script>

<template>
  <Transition name="mini-player-fade" appear>
    <div
      v-if="layoutStore.isMiniPlayer"
      class="mini-player"
      :style="colorStyle"
      role="region"
      :aria-label="t('core.miniPlayer')"
      data-tauri-drag-region="deep"
      @mousedown="onMouseDown">
      <div class="mini-player__cover">
        <img
          v-if="coverUrl"
          :key="coverUrl"
          v-skeleton
          :src="resizeImageUrl(coverUrl, IMAGE_SIZE.card)"
          alt=""
          referrerpolicy="no-referrer"
          draggable="false"
          class="mini-player__image"
          @error="hasImageError = true" />
        <AppIcon v-else name="ph:music-notes" />
      </div>

      <div class="mini-player__body">
        <div class="mini-player__window">
          <span class="mini-player__next">
            {{
              player.nextTrack.value
                ? t('player.upNext', { title: player.nextTrack.value.title })
                : t('core.appName')
            }}
          </span>
          <button
            type="button"
            class="mini-player__btn mini-player__btn--small"
            :class="{ 'mini-player__btn--active': isPinned }"
            :aria-label="t('core.pinMiniPlayer')"
            :aria-pressed="isPinned"
            @click="togglePin">
            <AppIcon
              :name="isPinned ? 'ph:push-pin-simple-fill' : 'ph:push-pin-simple'"
              size="0.8125rem" />
          </button>
          <button
            type="button"
            class="mini-player__btn mini-player__btn--small"
            :aria-label="t('core.exitMiniPlayer')"
            @click="layoutStore.toggleMiniPlayer()">
            <AppIcon name="ph:arrows-out-simple" size="0.8125rem" />
          </button>
          <button
            type="button"
            class="mini-player__btn mini-player__btn--small"
            :aria-label="t('core.actions.close')"
            @click="closeApp">
            <AppIcon name="ph:x" size="0.8125rem" />
          </button>
        </div>

        <p class="mini-player__title">
          {{ track?.title ?? t('player.noTrack') }}
        </p>
        <AppTrackArtists
          v-if="track"
          :track="track"
          class="mini-player__artist"
          @click.capture="onArtistClick" />

        <div class="mini-player__controls">
          <button
            type="button"
            class="mini-player__btn mini-player__btn--mode"
            :class="{ 'mini-player__btn--active': player.playbackOrder.value === 'random' }"
            :disabled="!track || player.isRemote.value"
            :aria-label="t('player.shuffle')"
            :aria-pressed="player.playbackOrder.value === 'random'"
            @click="player.toggleShuffle()">
            <AppIcon name="ph:shuffle" size="0.9375rem" />
          </button>
          <button
            type="button"
            class="mini-player__btn"
            :disabled="!player.hasPrev.value || player.isLocked.value"
            :aria-label="t('player.prev')"
            @click="player.playPrev()">
            <AppIcon name="ph:skip-back" size="1rem" />
          </button>
          <button
            type="button"
            class="mini-player__btn mini-player__btn--play"
            :disabled="!track || player.isPlayLocked.value"
            :aria-label="player.isPlaying.value ? t('player.pause') : t('player.play')"
            @click="player.togglePlay()">
            <AppSpinner v-if="player.isLoading.value" size="sm" />
            <AppIcon
              v-else
              :name="player.isPlaying.value ? 'ph:pause-fill' : 'ph:play-fill'"
              size="1rem" />
          </button>
          <button
            type="button"
            class="mini-player__btn"
            :disabled="!player.hasNext.value || player.isLocked.value"
            :aria-label="t('player.next')"
            @click="player.playNext()">
            <AppIcon name="ph:skip-forward" size="1rem" />
          </button>
          <button
            type="button"
            class="mini-player__btn mini-player__btn--mode"
            :class="{ 'mini-player__btn--active': player.repeatMode.value !== 'off' }"
            :disabled="!track || player.isRemote.value"
            :aria-label="t('player.repeat')"
            :aria-pressed="player.repeatMode.value !== 'off'"
            @click="player.toggleRepeat()">
            <AppIcon
              :name="player.repeatMode.value === 'one' ? 'ph:repeat-once' : 'ph:repeat'"
              size="0.9375rem" />
          </button>
          <span class="mini-player__time">
            {{ formatTime(player.currentTimeSeconds.value) }}
          </span>
        </div>

        <input
          type="range"
          class="mini-player__seek"
          min="0"
          step="0.5"
          :max="player.durationSeconds.value || 100"
          :value="player.currentTimeSeconds.value"
          :disabled="!track || player.isLocked.value"
          :aria-label="t('player.seek')"
          :aria-valuetext="formatTime(player.currentTimeSeconds.value)"
          :style="{ '--progress': `${progress * 100}%` }"
          @input="onSeek" />
      </div>
    </div>
  </Transition>
</template>

<style scoped lang="scss">
.mini-player {
  position: fixed;
  inset: 0;
  z-index: 200000;
  display: flex;
  overflow: hidden;
  background: linear-gradient(var(--hero-background), var(--hero-background)) var(--color-bg);
  color: var(--hero-foreground);
  user-select: none;

  &__cover {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    height: 100%;
    max-width: 45%;
    aspect-ratio: 1;
    overflow: hidden;
    background: var(--color-surface-raised);
    color: var(--color-text-secondary);
    font-size: 2rem;
  }

  &__image {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &__body {
    display: flex;
    flex: 1;
    flex-direction: column;
    box-sizing: border-box;
    min-width: 0;
    padding: 0.25rem 0.5rem 0.25rem 0.75rem;
  }

  &__window {
    display: flex;
    align-items: center;
    margin: 0 -0.25rem 0 0;
  }

  &__next {
    flex: 1;
    min-width: 0;
    margin-right: 0.5rem;
    overflow: hidden;
    color: var(--hero-muted);
    font-size: 0.6875rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__title,
  &__artist {
    flex-shrink: 0;
    margin: 0;
    overflow: hidden;
    line-height: 1.3;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__title {
    font-size: 0.8125rem;
    font-weight: var(--font-weight-semibold);
  }

  &__artist {
    display: block;
    color: var(--hero-muted);
    font-size: 0.75rem;
  }

  &__controls {
    display: flex;
    align-items: center;
    margin: auto 0 0 -0.375rem;
  }

  &__time {
    margin-left: auto;
    color: var(--hero-muted);
    font-size: 0.75rem;
    font-variant-numeric: tabular-nums;
  }

  &__btn {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 30px;
    height: 30px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-lg);
    background: none;
    color: inherit;
    cursor: pointer;
    transition:
      background-color var(--transition-fast),
      box-shadow var(--transition-fast);

    &:hover:not(:disabled) {
      background: color-mix(in srgb, currentColor 20%, transparent);
    }

    &:disabled {
      opacity: 0.4;
      cursor: default;
    }

    &--mode {
      position: relative;
    }

    &--mode#{&}--active::after {
      content: '';
      position: absolute;
      bottom: 1px;
      left: 50%;
      width: 3px;
      height: 3px;
      border-radius: 50%;
      background: var(--hero-button);
      transform: translateX(-50%);
    }

    &--small {
      width: 24px;
      height: 24px;
      color: var(--hero-muted);

      &:hover:not(:disabled) {
        color: var(--hero-foreground);
      }
    }

    &--small#{&}--active {
      color: var(--hero-button);
    }

    &--play {
      --spinner-color: currentColor;

      margin: 0 0.25rem;
      border-radius: var(--radius-play);
      background: var(--hero-button);
      color: var(--hero-button-foreground);

      &:hover:not(:disabled) {
        background: var(--hero-button);
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--hero-button) 35%, transparent);
      }
    }
  }

  &__seek {
    --track: linear-gradient(
      to right,
      var(--hero-button) var(--progress),
      color-mix(in srgb, var(--hero-foreground) 30%, transparent) var(--progress)
    );

    flex-shrink: 0;
    width: 100%;
    height: 14px;
    margin: 0;
    padding: 0;
    appearance: none;
    background: none;
    cursor: pointer;

    &:disabled {
      cursor: default;
    }

    &::-webkit-slider-runnable-track {
      height: 4px;
      border-radius: var(--radius-full);
      background: var(--track);
    }

    &::-webkit-slider-thumb {
      width: 12px;
      height: 12px;
      margin-top: -4px;
      appearance: none;
      border-radius: 50%;
      background: var(--hero-button);
      opacity: 0;
    }

    &::-moz-range-track {
      height: 4px;
      border-radius: var(--radius-full);
      background: var(--track);
    }

    &::-moz-range-thumb {
      width: 12px;
      height: 12px;
      border: 0;
      border-radius: 50%;
      background: var(--hero-button);
      opacity: 0;
    }

    &:hover:not(:disabled)::-webkit-slider-thumb,
    &:focus-visible::-webkit-slider-thumb {
      opacity: 1;
    }

    &:hover:not(:disabled)::-moz-range-thumb,
    &:focus-visible::-moz-range-thumb {
      opacity: 1;
    }
  }

  :is(&__btn, &__seek):focus-visible {
    outline: 2px solid var(--hero-foreground);
    outline-offset: -2px;
  }
}

.mini-player-fade-enter-active,
.mini-player-fade-leave-active {
  transition: opacity 0.2s ease;
}

.mini-player-fade-enter-from,
.mini-player-fade-leave-to {
  opacity: 0;
}
</style>
