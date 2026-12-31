<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';
import { useSponsorBlock } from '@/features/player/composables/useSponsorBlock';

import OfflineDownloadButton from '@/features/offline/components/DownloadButton.vue';
import PlayerMoreMenu from './PlayerMoreMenu.vue';

const player = usePlayer();
const playerStore = usePlayerStore();
const { segments: sponsorSegments } = useSponsorBlock();
const audioEl1 = ref<HTMLAudioElement | null>(null);
const audioEl2 = ref<HTMLAudioElement | null>(null);
const layoutStore = useLayoutStore();
const themeStore = useThemeStore();
const isGlass = computed(() => themeStore.layoutId === 'glass');
const { lyricsData, isLoading: lyricsLoading, fetchLyrics, getActiveLine } = useLyrics();

const isHydrated = ref(false);
const isNativeFullscreen = ref(false);
const isMobilePlayerOpen = ref(false);
const isMobileQueueOpen = ref(false);

function onTrackTriggerClick(): void {
  if (typeof window !== 'undefined' && window.innerWidth <= 768) {
    if (displayTrack.value) {
      isMobilePlayerOpen.value = true;
    }
    return;
  }
  toggleLyrics();
}

function closeMobilePlayer(): void {
  isMobilePlayerOpen.value = false;
  isMobileQueueOpen.value = false;
}

const isTauri = computed(
  () => isHydrated.value && typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
);

const isDesktopTauri = computed(
  () =>
    isTauri.value &&
    typeof navigator !== 'undefined' &&
    !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
);

const canFullscreen = computed(
  () => isHydrated.value && (isDesktopTauri.value || document.fullscreenEnabled)
);

const displayTrack = computed(() => (isHydrated.value ? player.currentTrack.value : null));

watch(displayTrack, (next) => {
  if (!next) {
    isMobilePlayerOpen.value = false;
    isMobileQueueOpen.value = false;
  }
});
const displayVolume = computed(() => (isHydrated.value ? player.volume.value : 1));
const isDraggingSeek = ref(false);
const localSeekTime = ref(0);

const displayTime = computed(() => {
  if (isDraggingSeek.value) return localSeekTime.value;
  if (!isHydrated.value) return 0;
  return player.currentTimeSeconds.value;
});
const displayDuration = computed(() => (isHydrated.value ? player.durationSeconds.value : 0));

let fullscreenResizeTimer: ReturnType<typeof setTimeout> | null = null;

function onWindowResizeFullscreen(): void {
  if (fullscreenResizeTimer) clearTimeout(fullscreenResizeTimer);
  fullscreenResizeTimer = setTimeout(() => {
    void syncNativeFullscreen();
  }, 150);
}

onMounted(() => {
  isHydrated.value = true;
  void syncNativeFullscreen();
  window.addEventListener('resize', onWindowResizeFullscreen, { passive: true });
  document.addEventListener('fullscreenchange', syncNativeFullscreen);
  onNuxtReady(() => {
    if (audioEl1.value && audioEl2.value) {
      player.bindAudio(audioEl1.value, audioEl2.value);
    }
  });
});

const playlistBtnRef = ref<HTMLElement | null>(null);
const playlistsStore = usePlaylistsStore();

const isInAnyPlaylist = computed(() => {
  return player.currentTrack.value
    ? playlistsStore.isTrackInAnyPlaylist(player.currentTrack.value.videoId)
    : false;
});

const previousVolume = ref(1);

const volumeIcon = computed(() => {
  if (displayVolume.value === 0) return 'ph:speaker-slash';
  if (displayVolume.value < 0.3) return 'ph:speaker-low';
  if (displayVolume.value < 0.7) return 'ph:speaker-high';
  return 'ph:speaker-high';
});

const isLyricsActive = computed(
  () =>
    isHydrated.value && layoutStore.isRightSidebarOpen && layoutStore.rightSidebarMode === 'lyrics'
);

watch(
  displayTrack,
  (track) => {
    if (track) fetchLyrics(track);
  },
  { immediate: true }
);

const mobileLyricsListRef = ref<HTMLElement | null>(null);
const mobileActiveLine = computed(() => getActiveLine(displayTime.value));
const syncedLines = computed(() => lyricsData.value?.synced ?? []);
const plainLyrics = computed(() => lyricsData.value?.plain ?? null);
const hasSyncedLyrics = computed(() => syncedLines.value.length > 0);
const hasAnyLyrics = computed(() => hasSyncedLyrics.value || !!plainLyrics.value);

const isShareOpen = ref(false);
const lyricTexts = computed(
  () =>
    lyricsData.value?.synced?.map(({ text }) => text) ??
    plainLyrics.value?.split('\n').filter((line) => line.trim()) ??
    []
);

let mobileAutoScroll = true;
const { start: startMobileScrollTimer, stop: stopMobileScrollTimer } = useTimeoutFn(
  () => {
    mobileAutoScroll = true;
    scrollMobileToActiveLine();
  },
  3000,
  { immediate: false }
);

let isMobileProgrammaticScroll = false;
const { start: startProgrammaticScrollTimer, stop: stopProgrammaticScrollTimer } = useTimeoutFn(
  () => {
    isMobileProgrammaticScroll = false;
  },
  800,
  { immediate: false }
);

function scrollMobileToActiveLine() {
  const idx = mobileActiveLine.value;
  if (!layoutStore.isMobileLyricsOpen || idx < 0) return;
  nextTick(() => {
    const container = mobileLyricsListRef.value;
    const el = container?.querySelector(`[data-line="${idx}"]`) as HTMLElement | null;
    if (el && container) {
      const containerRect = container.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const relativeTop = elRect.top - containerRect.top;
      const scrollPosition =
        container.scrollTop + relativeTop - containerRect.height / 2 + elRect.height / 2;

      isMobileProgrammaticScroll = true;
      stopProgrammaticScrollTimer();
      startProgrammaticScrollTimer();

      container.scrollTo({ top: scrollPosition, behavior: 'smooth' });
    }
  });
}

watch(mobileActiveLine, () => {
  if (!mobileAutoScroll) return;
  scrollMobileToActiveLine();
});

function onMobileLyricsScroll() {
  if (isMobileProgrammaticScroll) return;

  mobileAutoScroll = false;
  stopMobileScrollTimer();
  startMobileScrollTimer();
}

function toggleLyrics() {
  if (window.innerWidth <= 768) {
    layoutStore.toggleMobileLyrics();
    return;
  }
  if (isLyricsActive.value) {
    layoutStore.closeRightSidebar();
  } else {
    layoutStore.openRightSidebar('lyrics');
  }
}

const isPanelOpen = computed(() => isHydrated.value && layoutStore.isRightSidebarOpen);

function openMinimalistFromSheet(): void {
  closeMobilePlayer();
  layoutStore.toggleMinimalistView();
}

const isPlayDisabled = computed(() => !displayTrack.value || player.isPlayLocked.value);
const isSkipDisabled = computed(() => !displayTrack.value || player.isLocked.value);
const isOrderDisabled = computed(() => !displayTrack.value || player.isRemote.value);

const isVolumeOpen = ref(false);
const volumeRef = ref<HTMLElement | null>(null);
let isVolumeTouched = false;

function onVolumePointerDown(event: PointerEvent): void {
  isVolumeTouched = event.pointerType !== 'mouse';
}

function onVolumeClick(): void {
  if (isVolumeTouched && !isVolumeOpen.value && window.innerWidth <= 1100) {
    isVolumeOpen.value = true;
    return;
  }
  toggleMute();
}

onClickOutside(volumeRef, () => {
  isVolumeOpen.value = false;
});

function toggleMute() {
  if (displayVolume.value > 0) {
    previousVolume.value = displayVolume.value;
    player.setVolume(0);
  } else {
    player.setVolume(previousVolume.value);
  }
}

function formatTime(seconds: number): string {
  if (!seconds || !isFinite(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function onSeekInput(event: Event) {
  isDraggingSeek.value = true;
  const input = event.target as HTMLInputElement;
  localSeekTime.value = parseFloat(input.value);
}

function onSeekChange(event: Event) {
  isDraggingSeek.value = false;
  const input = event.target as HTMLInputElement;
  player.seek(parseFloat(input.value));
}

onBeforeUnmount(() => {
  if (fullscreenResizeTimer) {
    clearTimeout(fullscreenResizeTimer);
    fullscreenResizeTimer = null;
  }
  window.removeEventListener('resize', onWindowResizeFullscreen);
  document.removeEventListener('fullscreenchange', syncNativeFullscreen);
});

async function syncNativeFullscreen(): Promise<void> {
  if (isDesktopTauri.value) {
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      isNativeFullscreen.value = await getCurrentWindow().isFullscreen();
    } catch {
      isNativeFullscreen.value = false;
    }
    return;
  }
  isNativeFullscreen.value = Boolean(document.fullscreenElement);
}

async function toggleNativeFullscreen(): Promise<void> {
  if (isDesktopTauri.value) {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    const appWindow = getCurrentWindow();
    const next = !(await appWindow.isFullscreen());
    await appWindow.setFullscreen(next);
    isNativeFullscreen.value = next;
    return;
  }

  if (document.fullscreenElement) {
    await document.exitFullscreen();
    isNativeFullscreen.value = false;
  } else if (document.documentElement.requestFullscreen) {
    await document.documentElement.requestFullscreen();
    isNativeFullscreen.value = true;
  }
}

function onVolumeInput(event: Event) {
  const input = event.target as HTMLInputElement;
  player.setVolume(parseFloat(input.value));
}
</script>

<template>
  <div>
    <audio ref="audioEl1" preload="metadata" playsinline crossorigin="anonymous" />
    <audio ref="audioEl2" preload="metadata" playsinline crossorigin="anonymous" />
    <aside class="player-bar" :aria-label="$t('player.playerBar')">
      <GlassLens v-if="isGlass" />
      <div class="player-bar__mobile-progress" aria-hidden="true">
        <div
          class="player-bar__mobile-progress-fill"
          :style="{
            width: `${displayDuration > 0 ? Math.min(100, (displayTime / displayDuration) * 100) : 0}%`
          }"></div>
      </div>
      <div class="player-bar__left">
        <div class="player-bar__track-trigger" @click="onTrackTriggerClick">
          <ClientOnly>
            <div class="player-bar__artwork-frame">
              <div class="player-bar__artwork">
                <img
                  v-if="displayTrack?.thumbnailUrl || displayTrack?.videoId"
                  :src="
                    resizeImageUrl(displayTrack.thumbnailUrl, IMAGE_SIZE.thumb) ||
                    `https://i.ytimg.com/vi/${displayTrack.videoId}/hqdefault.jpg`
                  "
                  :alt="displayTrack?.title"
                  class="player-bar__img" />
                <AppIcon v-else name="ph:music-notes-simple" class="player-bar__img-placeholder" />
              </div>
            </div>
            <template #fallback>
              <div class="player-bar__artwork">
                <AppSkeleton width="100%" height="100%" />
              </div>
            </template>
          </ClientOnly>

          <ClientOnly>
            <div v-if="displayTrack" class="player-bar__info">
              <span class="player-bar__title">{{ displayTrack.title }}</span>
              <AppTrackArtists :track="displayTrack" class="player-bar__artist" />
            </div>
            <div v-else class="player-bar__info player-bar__info--empty">
              <span class="player-bar__title">{{ $t('player.noTrack') }}</span>
              <span class="player-bar__artist">{{ $t('player.startSomething') }}</span>
            </div>
            <template #fallback>
              <div class="player-bar__info player-bar__info--skeleton">
                <AppSkeleton height="12px" width="100%" border-radius="var(--radius-sm)" />
                <AppSkeleton height="10px" width="66%" border-radius="var(--radius-sm)" />
              </div>
            </template>
          </ClientOnly>
        </div>

        <ClientOnly>
          <div class="player-bar__actions">
            <AppTooltip
              :text="isInAnyPlaylist ? $t('playlists.inPlaylist') : $t('playlists.addToPlaylist')">
              <button
                ref="playlistBtnRef"
                class="player-bar__add-btn"
                :disabled="!displayTrack"
                :aria-label="$t('playlists.addToPlaylist')"
                @click="layoutStore.toggleAddToPlaylist()">
                <AppIcon v-if="isInAnyPlaylist" name="ph:check-circle-fill" class="text-success" />
                <AppIcon v-else name="ph:plus-circle" />
              </button>
            </AppTooltip>
            <div v-if="displayTrack" class="player-bar__download">
              <OfflineDownloadButton :track="displayTrack" />
            </div>
            <button
              class="player-bar__mobile-play-btn"
              :disabled="isPlayDisabled"
              :aria-label="player.isPlaying.value ? $t('player.pause') : $t('player.play')"
              @click.stop="player.togglePlay()">
              <AppSpinner v-if="player.isLoading.value" size="sm" />
              <AppIcon v-else-if="player.isPlaying.value" name="ph:pause-fill" />
              <AppIcon v-else name="ph:play-fill" />
            </button>
          </div>
          <template #fallback>
            <div class="player-bar__actions">
              <AppSkeleton width="24px" height="24px" border-radius="var(--radius-full)" />
              <AppSkeleton width="24px" height="24px" border-radius="var(--radius-full)" />
            </div>
          </template>
        </ClientOnly>
      </div>

      <div class="player-bar__center">
        <div class="player-bar__controls">
          <AppTooltip :text="$t('player.shuffle')">
            <button
              class="player-bar__btn player-bar__btn--secondary"
              :class="{
                'player-bar__btn--active': isHydrated
                  ? player.playbackOrder.value === 'random'
                  : false
              }"
              :disabled="isOrderDisabled"
              :aria-label="$t('player.shuffle')"
              @click="player.toggleShuffle()">
              <AppIcon name="ph:shuffle" />
            </button>
          </AppTooltip>

          <AppTooltip :text="$t('player.prev')">
            <button
              class="player-bar__btn player-bar__btn--secondary"
              :disabled="isSkipDisabled"
              :aria-label="$t('player.prev')"
              @click="player.playPrev()">
              <AppIcon name="ph:skip-back" />
            </button>
          </AppTooltip>

          <ClientOnly>
            <AppTooltip :text="player.isPlaying.value ? $t('player.pause') : $t('player.play')">
              <button
                class="player-bar__btn player-bar__btn--play"
                :disabled="isPlayDisabled"
                :aria-label="player.isPlaying.value ? $t('player.pause') : $t('player.play')"
                @click="player.togglePlay()">
                <AppSpinner v-if="player.isLoading.value" size="sm" />
                <AppIcon v-else-if="player.isPlaying.value" name="ph:pause-fill" />
                <AppIcon v-else name="ph:play-fill" />
              </button>
            </AppTooltip>
            <template #fallback>
              <AppSkeleton
                width="40px"
                height="40px"
                border-radius="var(--radius-full)"
                style="flex-shrink: 0" />
            </template>
          </ClientOnly>

          <AppTooltip :text="$t('player.next')">
            <button
              class="player-bar__btn player-bar__btn--secondary"
              :disabled="isHydrated ? !player.hasNext.value || isSkipDisabled : true"
              :aria-label="$t('player.next')"
              @click="player.playNext()">
              <AppIcon name="ph:skip-forward" />
            </button>
          </AppTooltip>

          <AppTooltip :text="$t('player.repeat')">
            <button
              class="player-bar__btn player-bar__btn--secondary"
              :class="{
                'player-bar__btn--active': isHydrated ? player.repeatMode.value !== 'off' : false
              }"
              :disabled="isOrderDisabled"
              :aria-label="$t('player.repeat')"
              @click="player.toggleRepeat()">
              <AppIcon
                data-allow-mismatch
                :name="
                  isHydrated && player.repeatMode.value === 'one' ? 'ph:repeat-once' : 'ph:repeat'
                " />
            </button>
          </AppTooltip>
        </div>

        <div class="player-bar__progress">
          <span class="player-bar__time" data-allow-mismatch>
            {{ formatTime(displayTime) }}
          </span>
          <div class="player-bar__slider-wrap">
            <input
              v-if="displayTrack"
              id="player-seek"
              class="player-bar__slider player-bar__slider--seek"
              type="range"
              min="0"
              :max="displayDuration || 1"
              :value="displayTime"
              :disabled="isSkipDisabled"
              step="any"
              :aria-label="$t('player.seek')"
              :style="{
                '--progress': (displayTime / (displayDuration || 1)) * 100 + '%',
                '--progress-ratio': displayTime / (displayDuration || 1)
              }"
              data-allow-mismatch
              @input="onSeekInput"
              @change="onSeekChange" />
            <div
              v-if="
                playerStore.sponsorBlockEnabled && displayDuration > 0 && sponsorSegments.length > 0
              "
              class="player-bar__sponsor-segments">
              <div
                v-for="(seg, idx) in sponsorSegments"
                :key="idx"
                class="player-bar__sponsor-segment"
                :style="{
                  left: `${(seg[0] / displayDuration) * 100}%`,
                  width: `${((seg[1] - seg[0]) / displayDuration) * 100}%`
                }" />
            </div>
            <AppSkeleton v-if="!displayTrack" height="4px" class="player-bar__slider--seek" />
          </div>
          <span class="player-bar__time" data-allow-mismatch>
            {{ formatTime(displayDuration) }}
          </span>
        </div>
      </div>

      <div class="player-bar__right">
        <PlayerMoreMenu
          :is-fullscreen="isNativeFullscreen"
          :can-minimize="isDesktopTauri"
          :can-fullscreen="canFullscreen"
          @minimalist="layoutStore.toggleMinimalistView()"
          @fullscreen="toggleNativeFullscreen()" />

        <div
          ref="volumeRef"
          class="player-bar__volume"
          :class="{ 'player-bar__volume--open': isVolumeOpen }"
          @keydown.esc="isVolumeOpen = false">
          <button
            class="player-bar__btn player-bar__volume-btn"
            :aria-label="$t('player.mute')"
            @pointerdown="onVolumePointerDown"
            @click="onVolumeClick">
            <ClientOnly>
              <AppIcon :name="volumeIcon" class="player-bar__volume-icon" />
              <template #fallback>
                <AppIcon name="ph:speaker-high" class="player-bar__volume-icon" />
              </template>
            </ClientOnly>
          </button>
          <div class="player-bar__volume-panel">
            <input
              v-if="displayTrack"
              id="player-volume"
              class="player-bar__slider player-bar__slider--volume"
              type="range"
              min="0"
              max="1"
              :value="displayVolume"
              step="0.01"
              :aria-label="$t('player.volume')"
              :style="{
                '--progress': displayVolume * 100 + '%',
                '--progress-ratio': displayVolume
              }"
              data-allow-mismatch
              @input="onVolumeInput" />
            <AppSkeleton v-else height="4px" width="100px" class="player-bar__slider--volume" />
          </div>
        </div>

        <AppTooltip :text="$t(isPanelOpen ? 'player.closeInfoPanel' : 'player.openInfoPanel')">
          <button
            id="player-panel-btn"
            class="player-bar__btn"
            :class="{ 'player-bar__btn--active': isPanelOpen }"
            :aria-label="$t(isPanelOpen ? 'player.closeInfoPanel' : 'player.openInfoPanel')"
            :aria-expanded="isPanelOpen"
            @click="layoutStore.toggleRightSidebar()">
            <AppIcon name="ph:sidebar-simple" class="player-bar__panel-icon" />
          </button>
        </AppTooltip>
      </div>
    </aside>

    <Teleport to="body">
      <Transition name="mobile-player-sheet">
        <div
          v-if="isMobilePlayerOpen && displayTrack"
          class="mobile-player-sheet"
          role="dialog"
          aria-modal="true"
          :aria-label="$t('player.playerBar')">
          <GlassBackdrop v-if="isGlass" is-contained />
          <div class="mobile-player-sheet__content">
            <div class="mobile-player-sheet__header">
              <button
                class="mobile-player-sheet__icon-btn"
                :aria-label="$t('player.closeInfoPanel')"
                @click="closeMobilePlayer">
                <AppIcon name="ph:caret-down-bold" />
              </button>
              <span class="mobile-player-sheet__label">
                {{
                  player.isRemote.value
                    ? $t('rooms.title')
                    : playerStore.playbackContext?.name || $t('player.nowPlaying')
                }}
              </span>
              <PlayerMoreMenu
                placement="bottom"
                can-listen-together
                :can-fullscreen="canFullscreen"
                :is-fullscreen="isNativeFullscreen"
                @minimalist="openMinimalistFromSheet"
                @fullscreen="toggleNativeFullscreen()" />
            </div>

            <div class="mobile-player-sheet__artwork-wrap">
              <img
                v-if="displayTrack.thumbnailUrl || displayTrack.videoId"
                :src="
                  resizeImageUrl(displayTrack.thumbnailUrl, IMAGE_SIZE.cover) ||
                  `https://i.ytimg.com/vi/${displayTrack.videoId}/hqdefault.jpg`
                "
                :alt="displayTrack.title"
                class="mobile-player-sheet__artwork" />
              <div v-else class="mobile-player-sheet__artwork mobile-player-sheet__artwork--empty">
                <AppIcon name="ph:music-notes-simple" />
              </div>
            </div>

            <div class="mobile-player-sheet__panel">
              <div class="mobile-player-sheet__track-row">
                <div class="mobile-player-sheet__track-info">
                  <span class="mobile-player-sheet__title">{{ displayTrack.title }}</span>
                  <AppTrackArtists :track="displayTrack" class="mobile-player-sheet__artist" />
                </div>
                <div class="mobile-player-sheet__track-actions">
                  <OfflineDownloadButton :track="displayTrack" />
                  <button
                    class="mobile-player-sheet__icon-btn"
                    :aria-label="$t('playlists.addToPlaylist')"
                    @click="layoutStore.toggleAddToPlaylist()">
                    <AppIcon
                      v-if="isInAnyPlaylist"
                      name="ph:check-circle-fill"
                      class="text-success" />
                    <AppIcon v-else name="ph:plus-circle" />
                  </button>
                </div>
              </div>

              <div class="mobile-player-sheet__progress">
                <div class="player-bar__slider-wrap">
                  <input
                    class="player-bar__slider player-bar__slider--seek mobile-player-sheet__seek"
                    type="range"
                    min="0"
                    :max="displayDuration || 1"
                    :value="displayTime"
                    :disabled="isSkipDisabled"
                    step="any"
                    :aria-label="$t('player.seek')"
                    :style="{
                      '--progress': (displayTime / (displayDuration || 1)) * 100 + '%',
                      '--progress-ratio': displayTime / (displayDuration || 1)
                    }"
                    @input="onSeekInput"
                    @change="onSeekChange" />
                </div>
                <div class="mobile-player-sheet__times">
                  <span>{{ formatTime(displayTime) }}</span>
                  <span>{{ formatTime(displayDuration) }}</span>
                </div>
              </div>

              <div class="mobile-player-sheet__controls">
                <button
                  class="mobile-player-sheet__ctrl"
                  :class="{
                    'mobile-player-sheet__ctrl--active': player.playbackOrder.value === 'random'
                  }"
                  :disabled="isOrderDisabled"
                  :aria-label="$t('player.shuffle')"
                  @click="player.toggleShuffle()">
                  <AppIcon name="ph:shuffle" />
                </button>

                <button
                  class="mobile-player-sheet__ctrl mobile-player-sheet__ctrl--skip"
                  :disabled="isSkipDisabled"
                  :aria-label="$t('player.prev')"
                  @click="player.playPrev()">
                  <AppIcon name="ph:skip-back" />
                </button>

                <button
                  class="mobile-player-sheet__play"
                  :disabled="isPlayDisabled"
                  :aria-label="player.isPlaying.value ? $t('player.pause') : $t('player.play')"
                  @click="player.togglePlay()">
                  <AppSpinner v-if="player.isLoading.value" size="md" />
                  <AppIcon v-else-if="player.isPlaying.value" name="ph:pause-fill" />
                  <AppIcon v-else name="ph:play-fill" />
                </button>

                <button
                  class="mobile-player-sheet__ctrl mobile-player-sheet__ctrl--skip"
                  :disabled="!player.hasNext.value || isSkipDisabled"
                  :aria-label="$t('player.next')"
                  @click="player.playNext()">
                  <AppIcon name="ph:skip-forward" />
                </button>

                <button
                  class="mobile-player-sheet__ctrl"
                  :class="{
                    'mobile-player-sheet__ctrl--active': player.repeatMode.value !== 'off'
                  }"
                  :disabled="isOrderDisabled"
                  :aria-label="$t('player.repeat')"
                  @click="player.toggleRepeat()">
                  <AppIcon
                    :name="player.repeatMode.value === 'one' ? 'ph:repeat-once' : 'ph:repeat'" />
                </button>
              </div>
            </div>

            <RoomStrip />
            <RoomReactionBar class="mobile-player-sheet__reactions" />

            <div class="mobile-player-sheet__extras">
              <button
                type="button"
                class="mobile-player-sheet__link"
                @click="layoutStore.toggleMobileLyrics()">
                {{ $t('player.lyrics') }}
              </button>
              <button
                type="button"
                class="mobile-player-sheet__link"
                @click="isMobileQueueOpen = true">
                {{ $t('player.queue') }}
              </button>
            </div>
          </div>
        </div>
      </Transition>

      <Transition name="mobile-lyrics">
        <div
          v-if="isMobileQueueOpen"
          class="mobile-lyrics-overlay"
          role="dialog"
          aria-modal="true"
          :aria-label="$t('player.queue')">
          <button
            type="button"
            class="mobile-lyrics-overlay__close mobile-lyrics-overlay__close--queue"
            :aria-label="$t('core.actions.close')"
            @click="isMobileQueueOpen = false">
            <AppIcon name="ph:x" />
          </button>
          <PlayerQueue />
        </div>
      </Transition>

      <Transition name="mobile-lyrics">
        <div
          v-if="layoutStore.isMobileLyricsOpen"
          class="mobile-lyrics-overlay"
          role="dialog"
          aria-modal="true"
          :aria-label="$t('player.lyrics')">
          <div class="mobile-lyrics-overlay__header">
            <div class="mobile-lyrics-overlay__track">
              <div class="mobile-lyrics-overlay__artwork">
                <img
                  v-if="displayTrack?.thumbnailUrl"
                  :src="resizeImageUrl(displayTrack.thumbnailUrl, IMAGE_SIZE.thumb)"
                  :alt="displayTrack?.title" />
                <AppIcon v-else name="ph:music-notes-simple" />
              </div>
              <div class="mobile-lyrics-overlay__meta">
                <span class="mobile-lyrics-overlay__title">
                  {{ displayTrack?.title ?? $t('player.noTrack') }}
                </span>
                <span class="mobile-lyrics-overlay__artist">{{ displayTrack?.artist }}</span>
              </div>
            </div>
            <button
              v-if="hasAnyLyrics"
              type="button"
              class="mobile-lyrics-overlay__close"
              :aria-label="$t('player.lyricsShare.title')"
              @click="isShareOpen = true">
              <AppIcon name="ph:share-network" />
            </button>
            <button
              id="mobile-lyrics-close"
              class="mobile-lyrics-overlay__close"
              :aria-label="$t('core.actions.close')"
              @click="layoutStore.closeMobileLyrics()">
              <AppIcon name="ph:x" />
            </button>
          </div>

          <div class="mobile-lyrics-overlay__body">
            <div v-if="lyricsLoading" class="mobile-lyrics-overlay__loading">
              <AppSpinner size="sm" />
              <span>{{ $t('player.lyricsLoading') }}</span>
            </div>
            <div v-else-if="!hasAnyLyrics" class="mobile-lyrics-overlay__empty">
              <AppIcon name="ph:file-x-duotone" />
              <p>{{ $t('player.lyricsNotFound') }}</p>
            </div>
            <div
              v-else-if="hasSyncedLyrics"
              ref="mobileLyricsListRef"
              class="mobile-lyrics-overlay__list"
              tabindex="0"
              role="region"
              :aria-label="$t('player.lyrics')"
              @scroll.passive="onMobileLyricsScroll">
              <p
                v-for="(line, idx) in syncedLines"
                :key="idx"
                :data-line="idx"
                class="mobile-lyrics-overlay__line"
                :class="{ 'mobile-lyrics-overlay__line--active': idx === mobileActiveLine }"
                @click="player.seek(line.time)">
                {{ line.text }}
              </p>
            </div>
            <div
              v-else
              class="mobile-lyrics-overlay__plain"
              tabindex="0"
              role="region"
              :aria-label="$t('player.lyrics')">
              <p class="mobile-lyrics-overlay__unsync">
                <AppIcon name="ph:warning" />
                {{ $t('player.lyricsNotSynced') }}
              </p>
              <p>{{ plainLyrics }}</p>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <LyricsShareModal
      v-if="displayTrack && layoutStore.isMobileLyricsOpen"
      v-model="isShareOpen"
      :track="displayTrack"
      :lines="lyricTexts"
      :active-index="mobileActiveLine" />

    <AddToPlaylistPopup
      v-if="!layoutStore.isMinimalistView && layoutStore.isAddToPlaylistOpen && displayTrack"
      :track="{
        videoId: displayTrack?.videoId || '',
        title: displayTrack?.title || '',
        artist: displayTrack?.artist || '',
        thumbnailUrl: displayTrack?.thumbnailUrl || '',
        durationMs: displayDuration * 1000
      }"
      :anchor="playlistBtnRef"
      @close="layoutStore.closeAddToPlaylist()" />
  </div>
</template>

<style lang="scss" scoped>
.player-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: var(--z-player);
  display: grid;
  grid-template-areas: 'left center right';
  grid-template-columns: minmax(0, 1fr) minmax(280px, 35rem) minmax(0, 1fr);
  align-items: center;
  gap: var(--space-8);
  padding: 0 var(--space-4);
  background: var(--color-bg);
  border-top: 1px solid var(--color-border);
  height: var(--player-height, 86px);

  &__left {
    grid-area: left;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
  }

  &__track-trigger {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    cursor: pointer;
  }

  &__center {
    grid-area: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }

  &__right {
    grid-area: right;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    min-width: 0;

    .player-bar__btn {
      width: 36px;
    }

    :deep(.player-more__trigger) {
      width: 36px;
      height: 40px;
      font-size: 1.25rem;
    }
  }

  &__volume {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }

  &__volume-panel {
    display: flex;
    align-items: center;
  }

  &__panel-icon {
    transform: scaleX(-1);
  }

  &__artwork-frame {
    position: relative;
    flex-shrink: 0;
  }

  &__artwork {
    flex-shrink: 0;
    width: 48px;
    height: 48px;
    border-radius: var(--radius-sm);
    overflow: hidden;
    background: var(--color-surface-hover);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &__img-placeholder {
    font-size: var(--text-xl);
    color: var(--color-text-secondary);
  }

  &__info {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;

    &--empty {
      justify-content: center;
      gap: 2px;
    }

    &--skeleton {
      justify-content: center;
      gap: 6px;
      flex: 1 1 120px;
      width: 120px;
      max-width: 140px;
      min-width: 0;
      overflow: hidden;
    }
  }

  .skeleton-box {
    background: var(--color-surface-raised);
    animation: pulse 1.5s infinite ease-in-out;
    border-radius: inherit;
  }

  .skeleton-line {
    background: var(--color-surface-raised);
    height: 10px;
    border-radius: var(--radius-sm);
    animation: pulse 1.5s infinite ease-in-out;

    &--title {
      width: 120px;
      height: 12px;
    }

    &--artist {
      width: 80px;
      height: 10px;
      opacity: 0.7;
    }
  }

  @keyframes pulse {
    0% {
      opacity: 0.5;
    }
    50% {
      opacity: 0.8;
    }
    100% {
      opacity: 0.5;
    }
  }

  &__title {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    color: var(--color-text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__artist {
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .artist-link {
    color: inherit;
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }

  &__controls {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-shrink: 0;
  }

  &__download {
    display: flex;

    :deep(.download-btn) {
      width: 1.5rem;
      height: 1.5rem;
      font-size: 1.5rem;
    }

    &:empty {
      display: none;
    }
  }

  &__add-btn {
    background: none;
    border: none;
    color: var(--color-text-secondary);
    font-size: var(--text-2xl);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: color var(--transition-fast);

    &:hover:not(:disabled) {
      color: var(--color-text-primary);
    }

    &:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }

  &__btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border: none;
    background: transparent;
    color: var(--color-text-primary);
    cursor: pointer;
    border-radius: var(--radius-lg);
    font-size: 1.25rem;
    transition:
      color var(--transition-fast),
      background-color var(--transition-fast);

    &:hover:not(:disabled) {
      color: var(--color-text-primary);
      background-color: var(--color-surface-hover);
    }

    &:disabled {
      opacity: 0.3;
      cursor: not-allowed;
    }

    &--active {
      color: var(--color-primary);
      position: relative;

      &::after {
        content: '';
        position: absolute;
        bottom: 2px;
        left: 50%;
        transform: translateX(-50%);
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background-color: var(--color-primary);
      }
    }

    &--play {
      width: 40px;
      height: 40px;
      font-size: 1.125rem;
      background: var(--color-primary);
      color: var(--color-primary-foreground);
      --spinner-color: var(--color-primary-foreground);
      border-radius: var(--radius-play);
      flex-shrink: 0;
      transition:
        background-color var(--transition-fast),
        filter var(--transition-fast);

      :deep(.spinner) {
        color: var(--color-primary-foreground);
      }

      &:hover:not(:disabled) {
        background: var(--color-primary-hover);
        color: var(--color-primary-foreground);
      }
    }
  }

  &__progress {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
  }

  &__time {
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
    font-variant-numeric: tabular-nums;
    min-width: 36px;
    text-align: center;
  }

  &__slider-wrap {
    position: relative;
    flex: 1;
    display: flex;
    align-items: center;
  }

  &__sponsor-segments {
    position: absolute;
    inset: 0;
    pointer-events: none;
    height: 4px;
    top: 50%;
    transform: translateY(-50%);
    border-radius: var(--radius-full);
    overflow: hidden;
  }

  &__sponsor-segment {
    position: absolute;
    top: 0;
    bottom: 0;
    background: rgba(0, 210, 130, 0.45);
    border-radius: 2px;
  }

  &__slider {
    -webkit-appearance: none;
    appearance: none;
    height: 4px;
    margin: 0;
    border-radius: var(--radius-full);
    background: var(--color-surface-hover);
    outline: none;
    cursor: pointer;

    &--seek {
      width: 100%;
    }

    &--volume {
      width: 96px;
    }

    &::-webkit-slider-runnable-track {
      background: linear-gradient(
        to right,
        var(--color-primary)
          calc(
            var(--thumb-radius, 6px) + var(--progress-ratio, 0) * (100% - var(--thumb-width, 12px))
          ),
        var(--color-border)
          calc(
            var(--thumb-radius, 6px) + var(--progress-ratio, 0) * (100% - var(--thumb-width, 12px))
          )
      );
      border-radius: var(--radius-full);
      height: 4px;
    }

    &:hover {
      &::-webkit-slider-runnable-track {
        background: linear-gradient(
          to right,
          var(--color-primary-hover)
            calc(
              var(--thumb-radius, 6px) + var(--progress-ratio, 0) *
                (100% - var(--thumb-width, 12px))
            ),
          var(--color-border-hover)
            calc(
              var(--thumb-radius, 6px) + var(--progress-ratio, 0) *
                (100% - var(--thumb-width, 12px))
            )
        );
      }
    }
  }

  @media (min-width: 769px) and (max-width: 1100px) {
    --side-actions-width: 108px;

    grid-template-columns: minmax(216px, 1fr) minmax(0, 20rem) minmax(216px, 1fr);
    gap: var(--space-4);

    &__left {
      display: contents;
    }

    &__track-trigger {
      grid-area: left;
    }

    &__actions {
      grid-area: right;
      justify-self: end;
      margin-right: calc(var(--side-actions-width) + var(--space-2));
    }

    &__right {
      justify-self: end;
      width: var(--side-actions-width);
    }

    &__volume-panel {
      position: absolute;
      right: 50%;
      bottom: 100%;
      box-sizing: border-box;
      width: 48px;
      height: 172px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface);
      box-shadow: var(--shadow-lg);
      opacity: 0;
      visibility: hidden;
      transform: translateX(50%);
      transition:
        opacity var(--transition-fast),
        visibility 0s linear 0.2s;
    }

    &__volume--open &__volume-panel,
    &__volume:has(:focus-visible) &__volume-panel {
      opacity: 1;
      visibility: visible;
      transition-delay: 0s;
    }

    @media (hover: hover) {
      &__volume:hover &__volume-panel {
        opacity: 1;
        visibility: visible;
        transition-delay: 0s;
      }
    }

    &__slider--volume {
      width: 136px;
      height: 44px;
      position: absolute;
      top: 50%;
      left: 50%;
      background: transparent;
      transform: translate(-50%, -50%) rotate(-90deg);
      touch-action: none;
    }
  }

  &__mobile-progress {
    display: none;
  }

  &__mobile-play-btn {
    display: none;
  }

  @media (max-width: 768px) {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    justify-content: center;
    gap: 0;
    padding: 0;
    bottom: calc(var(--tabs-height) + var(--safe-area-bottom));

    &__mobile-progress {
      display: block;
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 2px;
      background: color-mix(in srgb, var(--color-text-secondary) 22%, transparent);
      overflow: hidden;
    }

    &__mobile-progress-fill {
      height: 100%;
      background: var(--color-primary);
      transition: width 0.15s linear;
    }

    &__left {
      width: 100%;
      flex: 1 1 auto;
      display: flex;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-2) var(--space-3);
      min-width: 0;
    }

    &__track-trigger {
      flex: 1 1 0;
      min-width: 0;
      gap: var(--space-3);
    }

    &__artwork {
      width: 48px;
      height: 48px;
      border-radius: var(--radius-sm);
    }

    &__info {
      flex: 1 1 0;
      min-width: 0;

      &--skeleton {
        flex: 1 1 120px;
        width: auto;
        max-width: 140px;
      }
    }

    &__title {
      font-size: var(--text-sm);
    }

    &__artist {
      font-size: var(--text-xs);
    }

    &__actions {
      margin-left: auto;
      flex-shrink: 0;
      gap: var(--space-1);
    }

    &__download {
      display: none;
    }

    &__add-btn {
      width: 36px;
      height: 36px;
      font-size: 1.35rem;
    }

    &__mobile-play-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      border-radius: var(--radius-play);
      border: none;
      background: var(--color-primary);
      color: var(--color-primary-foreground);
      --spinner-color: var(--color-primary-foreground);
      font-size: 1.25rem;
      cursor: pointer;
      flex-shrink: 0;
      transition: transform var(--transition-fast);

      &:active:not(:disabled) {
        transform: scale(0.94);
      }

      &:disabled {
        opacity: 0.45;
      }
    }

    &__center,
    &__right {
      display: none !important;
    }
  }
}

.text-success {
  color: hsl(140, 60%, 50%) !important;
}

.mobile-lyrics-overlay {
  position: fixed;
  inset: 0;
  z-index: calc(var(--z-player) + 10);
  background: var(--color-bg);
  display: flex;
  flex-direction: column;
  overscroll-behavior: contain;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: calc(var(--safe-area-top) + var(--space-3)) var(--space-4) var(--space-3);
    border-bottom: 1px solid var(--color-border);
    gap: var(--space-3);
    flex-shrink: 0;
  }

  &__track {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    flex: 1;
  }

  &__artwork {
    width: 44px;
    height: 44px;
    border-radius: var(--radius-md);
    background: var(--color-surface-hover);
    overflow: hidden;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-secondary);
    font-size: var(--text-xl);

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__meta {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 2px;
  }

  &__title {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    color: var(--color-text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__artist {
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__close {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: none;
    background: var(--color-surface-hover);
    color: var(--color-text-primary);
    cursor: pointer;
    border-radius: var(--radius-full);
    font-size: 1.25rem;
    transition: all var(--transition-fast);

    &:hover {
      background: var(--color-border);
    }

    &--queue {
      align-self: flex-end;
      width: 44px;
      height: 44px;
      margin: calc(var(--safe-area-top) + var(--space-3)) var(--space-3) 0;
    }
  }

  &__body {
    flex: 1;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  &__loading,
  &__empty {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
    padding: var(--space-8);
    text-align: center;
  }

  &__list {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    padding: var(--space-8) var(--space-6);
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    -webkit-overflow-scrolling: touch;
    width: 100%;
    box-sizing: border-box;

    @media (max-width: 768px) {
      padding: var(--space-8) var(--space-8);
    }
  }

  &__line {
    font-size: var(--text-xl);
    font-weight: var(--font-weight-semibold);
    color: var(--color-text-secondary);
    line-height: var(--leading-relaxed);
    margin: 0;
    cursor: pointer;
    opacity: 0.9;
    word-break: break-word;
    overflow-wrap: break-word;
    white-space: pre-wrap;
    width: 100%;
    max-width: 100%;
    box-sizing: border-box;
    text-align: center;
    transform-origin: center center;
    transition:
      color var(--transition-base),
      opacity var(--transition-base),
      font-size var(--transition-base);

    &--active {
      color: var(--color-text-primary);
      opacity: 1;
      font-size: var(--text-2xl);

      @media (max-width: 768px) {
        font-size: var(--text-xl);
      }
    }

    body.audio-reactive-lyrics &--active {
      transform: scale(calc(1.01 + var(--audio-bass, 0) * 0.08));
      text-shadow: 0 0 calc(5px + var(--audio-bass, 0) * 15px)
        hsla(
          var(--color-primary-h),
          var(--color-primary-s),
          var(--color-primary-l),
          calc(0.3 + var(--audio-bass, 0) * 0.7)
        );
      transition:
        transform 0.05s ease-out,
        text-shadow 0.05s ease-out;
    }
  }

  &__plain {
    flex: 1;
    overflow-y: auto;
    padding: var(--space-6);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);

    p {
      margin: 0;
      font-size: var(--text-base);
      color: var(--color-text-secondary);
      line-height: var(--leading-relaxed);
      white-space: pre-line;
    }
  }

  &__unsync {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    font-size: var(--text-xs);
    background: var(--color-surface-hover);
    border-radius: var(--radius-full);
    padding: var(--space-1) var(--space-3);
    align-self: flex-start;
    color: var(--color-text-secondary);
  }
}

.mobile-player-sheet {
  position: fixed;
  inset: 0;
  z-index: calc(var(--z-player) + 5);
  background: var(--color-bg);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  overscroll-behavior: contain;

  &__content {
    position: relative;
    z-index: 1;
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: calc(var(--safe-area-top) + var(--space-5)) var(--space-6)
      calc(var(--safe-area-bottom) + var(--space-5));
    min-height: 0;
    overflow-y: auto;
  }

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    flex-shrink: 0;
    margin: 0 calc(var(--space-3) * -1);
  }

  &__label {
    min-width: 0;
    overflow: hidden;
    color: var(--color-text-primary);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__icon-btn {
    width: 44px;
    height: 44px;
    border-radius: var(--radius-lg);
    border: none;
    background: transparent;
    color: var(--color-text-primary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 1.5rem;
    cursor: pointer;
    flex-shrink: 0;
    transition:
      background-color var(--transition-fast),
      color var(--transition-fast);

    &:hover,
    &:active {
      background: var(--color-surface-hover);
    }

    &--active {
      color: var(--color-primary);
    }
  }

  &__artwork-wrap {
    display: flex;
    justify-content: center;
    flex-shrink: 0;
    margin: var(--space-8) 0;
  }

  &__artwork {
    width: min(100%, 48dvh);
    aspect-ratio: 1;
    object-fit: cover;
    border-radius: var(--radius-md);

    &--empty {
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--color-surface-raised);
      color: var(--color-text-secondary);
      font-size: 4rem;
    }
  }

  &__panel {
    flex-shrink: 0;
  }

  &__track-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    flex-shrink: 0;
  }

  &__track-info {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    flex: 1;
  }

  &__title {
    font-size: 1.75rem;
    font-weight: var(--font-weight-heading);
    letter-spacing: var(--heading-spacing);
    line-height: 1.2;
    color: var(--color-text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__artist {
    font-size: var(--text-base);
    color: var(--color-text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__track-actions {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    flex-shrink: 0;

    :deep(.download-btn) {
      width: 44px;
      height: 44px;
      font-size: 1.5rem;
    }
  }

  &__progress {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    flex-shrink: 0;
    margin-top: var(--space-6);
  }

  &__seek {
    width: 100%;
  }

  &__times {
    display: flex;
    justify-content: space-between;
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
    font-variant-numeric: tabular-nums;
  }

  &__controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: var(--space-5) calc(var(--space-2) * -1) 0;
    flex-shrink: 0;
  }

  &__ctrl {
    width: 44px;
    height: 44px;
    border-radius: var(--radius-play);
    border: none;
    background: transparent;
    color: var(--color-text-primary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 1.5rem;
    cursor: pointer;

    &--skip {
      font-size: 2rem;
    }

    &--active {
      color: var(--color-primary);
    }

    &:disabled {
      opacity: 0.35;
    }
  }

  &__play {
    width: 68px;
    height: 68px;
    border-radius: var(--radius-play);
    border: none;
    background: var(--color-primary);
    color: var(--color-primary-foreground);
    --spinner-color: var(--color-primary-foreground);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 2rem;
    cursor: pointer;
    transition: transform var(--transition-fast);

    &:active {
      transform: scale(0.95);
    }

    &:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
  }

  &__reactions {
    margin-top: var(--space-2);
  }

  &__content:has(&__reactions) &__artwork-wrap {
    margin-block: var(--space-4);
  }

  &__extras {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-shrink: 0;
    margin-top: auto;
    padding-top: var(--space-6);
  }

  &__link {
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--color-text-primary);
    font: inherit;
    font-weight: var(--font-weight-medium);
    cursor: pointer;
  }
}

.mobile-player-sheet-enter-active,
.mobile-player-sheet-leave-active {
  transition: transform 0.32s cubic-bezier(0.32, 0.72, 0, 1);
}

.mobile-player-sheet-enter-from,
.mobile-player-sheet-leave-to {
  transform: translateY(100%);
}

.mobile-lyrics-enter-active,
.mobile-lyrics-leave-active {
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.mobile-lyrics-enter-from,
.mobile-lyrics-leave-to {
  transform: translateY(100%);
}
</style>
