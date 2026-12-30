<script setup lang="ts">
import { useSponsorBlock } from '@/features/player/composables/useSponsorBlock';

import OfflineDownloadButton from '@/features/offline/components/DownloadButton.vue';

const player = usePlayer();
const playerStore = usePlayerStore();
const { segments: sponsorSegments } = useSponsorBlock();
const audioEl1 = ref<HTMLAudioElement | null>(null);
const audioEl2 = ref<HTMLAudioElement | null>(null);
const layoutStore = useLayoutStore();
const { lyricsData, isLoading: lyricsLoading, fetchLyrics, getActiveLine } = useLyrics();

const isHydrated = ref(false);
const isNativeFullscreen = ref(false);
const isMobilePlayerOpen = ref(false);

function onTrackTriggerClick(): void {
  if (typeof window !== 'undefined' && window.innerWidth <= 600) {
    if (displayTrack.value) {
      isMobilePlayerOpen.value = true;
    }
    return;
  }
  toggleLyrics();
}

function closeMobilePlayer(): void {
  isMobilePlayerOpen.value = false;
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

const displayTrack = computed(() => (isHydrated.value ? player.currentTrack.value : null));

watch(displayTrack, (next) => {
  if (!next) {
    isMobilePlayerOpen.value = false;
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
  if (displayVolume.value === 0) return 'ph:speaker-slash-fill';
  if (displayVolume.value < 0.3) return 'ph:speaker-low-fill';
  if (displayVolume.value < 0.7) return 'ph:speaker-high-fill';
  return 'ph:speaker-high-fill';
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
                    displayTrack.thumbnailUrl ||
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
            <OfflineDownloadButton
              v-if="displayTrack"
              :track="displayTrack"
              size="sm"
              class="player-bar__download-btn" />
            <button
              class="player-bar__mobile-play-btn"
              :disabled="!displayTrack"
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
              :disabled="!displayTrack"
              :aria-label="$t('player.shuffle')"
              @click="player.toggleShuffle()">
              <AppIcon name="ph:shuffle" />
            </button>
          </AppTooltip>

          <AppTooltip :text="$t('player.prev')">
            <button
              class="player-bar__btn player-bar__btn--secondary"
              :disabled="!displayTrack"
              :aria-label="$t('player.prev')"
              @click="player.playPrev()">
              <AppIcon name="ph:skip-back-fill" />
            </button>
          </AppTooltip>

          <ClientOnly>
            <AppTooltip :text="player.isPlaying.value ? $t('player.pause') : $t('player.play')">
              <button
                class="player-bar__btn player-bar__btn--play"
                :disabled="!displayTrack"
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
              :disabled="isHydrated ? !player.hasNext.value || !player.currentTrack.value : true"
              :aria-label="$t('player.next')"
              @click="player.playNext()">
              <AppIcon name="ph:skip-forward-fill" />
            </button>
          </AppTooltip>

          <AppTooltip :text="$t('player.repeat')">
            <button
              class="player-bar__btn player-bar__btn--secondary"
              :class="{
                'player-bar__btn--active': isHydrated ? player.repeatMode.value !== 'off' : false
              }"
              :disabled="!displayTrack"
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
              :disabled="!displayTrack"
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
        <AppTooltip v-if="isDesktopTauri" :text="$t('core.miniPlayer')">
          <button
            class="player-bar__btn"
            :aria-label="$t('core.miniPlayer')"
            @click="layoutStore.toggleMiniPlayer()">
            <AppIcon name="ph:picture-in-picture-fill" />
          </button>
        </AppTooltip>
        <SleepTimerButton />
        <AppTooltip :text="$t('player.karaokeMode')">
          <button
            class="player-bar__btn"
            :class="{ 'player-bar__btn--active': isHydrated ? player.isKaraoke.value : false }"
            :aria-label="$t('player.karaokeMode')"
            @click="player.toggleKaraoke()">
            <AppIcon name="ph:magic-wand" />
          </button>
        </AppTooltip>
        <AppTooltip :text="$t('player.lyrics')">
          <button
            id="player-lyrics-btn"
            class="player-bar__btn player-bar__btn--lyrics"
            :class="{
              'player-bar__btn--active': isLyricsActive || layoutStore.isMobileLyricsOpen
            }"
            :aria-label="$t('player.lyrics')"
            @click="toggleLyrics">
            <AppIcon name="ph:microphone-stage" />
          </button>
        </AppTooltip>

        <div class="player-bar__volume">
          <AppTooltip :text="$t('player.mute')">
            <button
              class="player-bar__btn player-bar__volume-btn"
              :aria-label="$t('player.mute')"
              @click="toggleMute">
              <ClientOnly>
                <AppIcon :name="volumeIcon" class="player-bar__volume-icon" />
                <template #fallback>
                  <AppIcon name="ph:speaker-high-fill" class="player-bar__volume-icon" />
                </template>
              </ClientOnly>
            </button>
          </AppTooltip>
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

        <AppTooltip :text="$t('player.minimalistView')">
          <button
            class="player-bar__btn"
            :class="{ 'player-bar__btn--active': layoutStore.isMinimalistView }"
            :aria-label="$t('player.minimalistView')"
            @click="layoutStore.toggleMinimalistView()">
            <AppIcon name="ph:monitor-play-bold" />
          </button>
        </AppTooltip>

        <AppTooltip
          :text="$t(isNativeFullscreen ? 'player.exitFullscreen' : 'player.enterFullscreen')">
          <button
            class="player-bar__btn player-bar__fullscreen-btn"
            :class="{ 'player-bar__btn--active': isNativeFullscreen }"
            :aria-label="
              $t(isNativeFullscreen ? 'player.exitFullscreen' : 'player.enterFullscreen')
            "
            @click="toggleNativeFullscreen()">
            <AppIcon :name="isNativeFullscreen ? 'ph:corners-in-bold' : 'ph:corners-out-bold'" />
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
          <div
            class="mobile-player-sheet__bg"
            :style="
              displayTrack.thumbnailUrl || displayTrack.videoId
                ? {
                    backgroundImage: `url('${displayTrack.thumbnailUrl || `https://i.ytimg.com/vi/${displayTrack.videoId}/hqdefault.jpg`}')`
                  }
                : undefined
            "></div>
          <div class="mobile-player-sheet__overlay"></div>

          <div class="mobile-player-sheet__content">
            <div class="mobile-player-sheet__header">
              <button
                class="mobile-player-sheet__icon-btn"
                :aria-label="$t('player.closeInfoPanel')"
                @click="closeMobilePlayer">
                <AppIcon name="ph:caret-down-bold" />
              </button>
              <span class="mobile-player-sheet__label">{{ $t('player.playerBar') }}</span>
              <div class="mobile-player-sheet__header-spacer"></div>
            </div>

            <div class="mobile-player-sheet__artwork-wrap">
              <img
                v-if="displayTrack.thumbnailUrl || displayTrack.videoId"
                :src="
                  displayTrack.thumbnailUrl ||
                  `https://i.ytimg.com/vi/${displayTrack.videoId}/hqdefault.jpg`
                "
                :alt="displayTrack.title"
                class="mobile-player-sheet__artwork" />
              <div v-else class="mobile-player-sheet__artwork mobile-player-sheet__artwork--empty">
                <AppIcon name="ph:music-notes-simple" />
              </div>
            </div>

            <div class="mobile-player-sheet__track-row">
              <div class="mobile-player-sheet__track-info">
                <span class="mobile-player-sheet__title">{{ displayTrack.title }}</span>
                <AppTrackArtists :track="displayTrack" class="mobile-player-sheet__artist" />
              </div>
              <div class="mobile-player-sheet__track-actions">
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
                <OfflineDownloadButton :track="displayTrack" size="sm" />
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
                :aria-label="$t('player.shuffle')"
                @click="player.toggleShuffle()">
                <AppIcon name="ph:shuffle" />
              </button>

              <button
                class="mobile-player-sheet__ctrl mobile-player-sheet__ctrl--skip"
                :aria-label="$t('player.prev')"
                @click="player.playPrev()">
                <AppIcon name="ph:skip-back-fill" />
              </button>

              <button
                class="mobile-player-sheet__play"
                :aria-label="player.isPlaying.value ? $t('player.pause') : $t('player.play')"
                @click="player.togglePlay()">
                <AppSpinner v-if="player.isLoading.value" size="md" />
                <AppIcon v-else-if="player.isPlaying.value" name="ph:pause-fill" />
                <AppIcon v-else name="ph:play-fill" />
              </button>

              <button
                class="mobile-player-sheet__ctrl mobile-player-sheet__ctrl--skip"
                :disabled="!player.hasNext.value"
                :aria-label="$t('player.next')"
                @click="player.playNext()">
                <AppIcon name="ph:skip-forward-fill" />
              </button>

              <button
                class="mobile-player-sheet__ctrl"
                :class="{
                  'mobile-player-sheet__ctrl--active': player.repeatMode.value !== 'off'
                }"
                :aria-label="$t('player.repeat')"
                @click="player.toggleRepeat()">
                <AppIcon
                  :name="player.repeatMode.value === 'one' ? 'ph:repeat-once' : 'ph:repeat'" />
              </button>
            </div>

            <div class="mobile-player-sheet__extras">
              <SleepTimerButton />
              <button
                class="mobile-player-sheet__icon-btn"
                :class="{ 'mobile-player-sheet__icon-btn--active': player.isKaraoke.value }"
                :aria-label="$t('player.karaokeMode')"
                @click="player.toggleKaraoke()">
                <AppIcon name="ph:magic-wand" />
              </button>
              <button
                class="mobile-player-sheet__icon-btn"
                :class="{
                  'mobile-player-sheet__icon-btn--active':
                    isLyricsActive || layoutStore.isMobileLyricsOpen
                }"
                :aria-label="$t('player.lyrics')"
                @click="toggleLyrics">
                <AppIcon name="ph:microphone-stage" />
              </button>
              <button
                class="mobile-player-sheet__icon-btn"
                :class="{ 'mobile-player-sheet__icon-btn--active': layoutStore.isMinimalistView }"
                :aria-label="$t('player.minimalistView')"
                @click="
                  closeMobilePlayer();
                  layoutStore.toggleMinimalistView();
                ">
                <AppIcon name="ph:monitor-play-bold" />
              </button>
              <button
                class="mobile-player-sheet__icon-btn"
                :class="{ 'mobile-player-sheet__icon-btn--active': isNativeFullscreen }"
                :aria-label="
                  $t(isNativeFullscreen ? 'player.exitFullscreen' : 'player.enterFullscreen')
                "
                @click="toggleNativeFullscreen()">
                <AppIcon
                  :name="isNativeFullscreen ? 'ph:corners-in-bold' : 'ph:corners-out-bold'" />
              </button>
            </div>
          </div>
        </div>
      </Transition>

      <Transition name="mobile-lyrics">
        <div
          v-if="layoutStore.isMobileLyricsOpen"
          class="mobile-lyrics-overlay"
          role="dialog"
          aria-modal="true">
          <div class="mobile-lyrics-overlay__header">
            <div class="mobile-lyrics-overlay__track">
              <div class="mobile-lyrics-overlay__artwork">
                <img
                  v-if="displayTrack?.thumbnailUrl"
                  :src="displayTrack.thumbnailUrl"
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
              id="mobile-lyrics-close"
              class="mobile-lyrics-overlay__close"
              :aria-label="$t('player.closeInfoPanel')"
              @click="layoutStore.closeMobileLyrics()">
              <AppIcon name="ph:x-bold" />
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
            <div v-else class="mobile-lyrics-overlay__plain">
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
  grid-template-columns: minmax(0, 1fr) minmax(280px, 1.5fr) minmax(0, 1fr);
  align-items: center;
  gap: var(--space-4);
  padding: 0 var(--space-6);
  background: var(--color-bg);
  border-top: 1px solid var(--color-border);
  height: var(--player-height, 90px);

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
    gap: var(--space-2);
  }

  &__right {
    grid-area: right;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    min-width: 0;
    gap: var(--space-1);

    .player-bar__btn,
    :deep(.sleep-timer__btn) {
      width: 30px;
      height: 30px;
      font-size: 18px;
    }
  }

  &__volume {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  &__artwork-frame {
    position: relative;
    flex-shrink: 0;
  }

  &__artwork {
    flex-shrink: 0;
    width: 56px;
    height: 56px;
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
    gap: var(--space-4);
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-shrink: 0;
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
    width: 32px;
    height: 32px;
    border: none;
    background: transparent;
    color: var(--color-text-secondary);
    cursor: pointer;
    border-radius: var(--radius-full);
    font-size: var(--text-xl);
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
      font-size: var(--text-xl);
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

  &__volume-icon {
    color: var(--color-text-secondary);
    font-size: var(--text-base);
    flex-shrink: 0;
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
      width: 100px;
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

  &__mobile-actions {
    display: none;
  }

  @media (max-width: 1200px) {
    grid-template-columns: minmax(140px, 1fr) minmax(240px, 1.5fr) auto;
    gap: var(--space-3);
    padding: 0 var(--space-4);

    &__controls {
      gap: var(--space-2);
    }

    &__right {
      gap: 2px;

      .player-bar__btn,
      :deep(.sleep-timer__btn) {
        width: 28px;
        height: 28px;
        font-size: 16px;
      }
    }

    &__slider--volume {
      width: 56px;
    }
  }

  @media (max-width: 860px) {
    grid-template-areas:
      'left right'
      'controls controls'
      'progress progress';
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-rows: auto auto auto;
    gap: var(--space-1) var(--space-3);
    padding: var(--space-2) var(--space-4);
    height: auto;
    min-height: var(--player-height, 90px);

    &__center {
      display: contents;
    }

    &__controls {
      grid-area: controls;
      justify-content: center;
      gap: var(--space-3);

      .player-bar__btn {
        width: 28px;
        height: 28px;
        font-size: var(--text-base);
      }
      .player-bar__btn--play {
        width: 34px;
        height: 34px;
        font-size: var(--text-lg);
      }
    }

    &__progress {
      grid-area: progress;
      margin-top: 2px;
    }

    &__right {
      gap: 2px;

      .player-bar__btn,
      :deep(.sleep-timer__btn) {
        width: 28px;
        height: 28px;
        font-size: 16px;
      }
    }

    &__slider--volume {
      width: 56px;
    }

    &__artwork {
      width: 40px;
      height: 40px;
    }

    &__title {
      font-size: var(--text-xs);
    }

    &__artist {
      font-size: 10px;
    }

    &__time {
      font-size: 10px;
      min-width: 28px;
    }
  }

  &__mobile-progress {
    display: none;
  }

  &__mobile-play-btn {
    display: none;
  }

  @media (max-width: 600px) {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    justify-content: center;
    gap: 0;
    padding: 0;
    padding-bottom: env(safe-area-inset-bottom, 0px);
    height: auto !important;
    min-height: 68px !important;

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
      width: 44px;
      height: 44px;
      border-radius: var(--radius-md);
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

    &__download-btn {
      display: none !important;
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
      width: 40px;
      height: 40px;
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
    padding: calc(max(var(--safe-area-top, 0px), var(--space-2)) + var(--space-4)) var(--space-4)
      var(--space-3);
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
    width: 36px;
    height: 36px;
    border: none;
    background: var(--color-surface-hover);
    color: var(--color-text-primary);
    cursor: pointer;
    border-radius: var(--radius-full);
    font-size: var(--text-base);
    transition: all var(--transition-fast);

    &:hover {
      background: var(--color-border);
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
    opacity: 0.4;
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

  &__bg {
    position: absolute;
    inset: -40px;
    background-size: cover;
    background-position: center;
    filter: blur(48px) saturate(1.2);
    opacity: 0.45;
    transform: scale(1.1);
    pointer-events: none;
  }

  &__overlay {
    position: absolute;
    inset: 0;
    background: linear-gradient(
      to bottom,
      color-mix(in srgb, var(--color-bg) 55%, transparent) 0%,
      color-mix(in srgb, var(--color-bg) 88%, transparent) 60%,
      var(--color-bg) 100%
    );
    pointer-events: none;
  }

  &__content {
    position: relative;
    z-index: 1;
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: calc(max(var(--safe-area-top, 0px), var(--space-2)) + var(--space-3)) var(--space-5)
      calc(env(safe-area-inset-bottom, 0px) + var(--space-6));
    gap: var(--space-4);
    min-height: 0;
    overflow-y: auto;
  }

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-shrink: 0;
  }

  &__label {
    font-size: var(--text-xs);
    font-weight: var(--font-weight-bold);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: var(--color-text-secondary);
  }

  &__header-spacer {
    width: 40px;
    height: 40px;
  }

  &__icon-btn {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: none;
    background: transparent;
    color: var(--color-text-primary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 1.35rem;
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
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 0;
    padding: var(--space-2) 0;
  }

  &__artwork {
    width: min(82vw, 340px);
    aspect-ratio: 1;
    object-fit: cover;
    border-radius: var(--radius-xl);
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.5);

    &--empty {
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--color-surface-raised);
      color: var(--color-text-secondary);
      font-size: 4rem;
    }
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
    font-size: var(--text-xl);
    font-weight: var(--font-weight-bold);
    color: var(--color-text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__artist {
    font-size: var(--text-sm);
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
  }

  &__progress {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    flex-shrink: 0;
  }

  &__seek {
    width: 100%;
    height: 5px;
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
    padding: var(--space-1) var(--space-2);
    flex-shrink: 0;
  }

  &__ctrl {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    border: none;
    background: transparent;
    color: var(--color-text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 1.35rem;
    cursor: pointer;

    &--skip {
      font-size: 1.75rem;
      color: var(--color-text-primary);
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
    border-radius: 50%;
    border: none;
    background: var(--color-primary);
    color: var(--color-primary-foreground);
    --spinner-color: var(--color-primary-foreground);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 2rem;
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
    cursor: pointer;
    transition: transform var(--transition-fast);

    &:active {
      transform: scale(0.95);
    }
  }

  &__extras {
    display: flex;
    align-items: center;
    justify-content: space-around;
    padding-top: var(--space-2);
    flex-shrink: 0;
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
