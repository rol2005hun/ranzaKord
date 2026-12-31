<script setup lang="ts">
import { useMusicVideo } from '@/features/player/composables/useMusicVideo';
import { useSponsorBlock } from '@/features/player/composables/useSponsorBlock';
import { createFrameLimiter, getCanvasPixelRatio } from '@/utils/canvas';
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { LyricLine } from '../types/sidebar.types';

import OfflineDownloadButton from '@/features/offline/components/DownloadButton.vue';
import FullscreenArtistInsights from '@/features/player/components/FullscreenArtistInsights.vue';

const player = usePlayer();
const playerStore = usePlayerStore();
const layoutStore = useLayoutStore();
const { segments: sponsorSegments } = useSponsorBlock();
const { insights: artistInsights, isLoading: isArtistInsightsLoading } =
  useFullscreenArtistInsights();

const isDesktopTauri = computed(
  () =>
    typeof window !== 'undefined' &&
    '__TAURI_INTERNALS__' in window &&
    !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
);

const isNativeFullscreen = ref(false);
const isScrollHintVisible = ref(false);
const isControlsIdle = ref(false);
const isHoveringControls = ref(false);
let scrollHintTimer: number | null = null;
let controlsIdleTimer: number | null = null;
const playlistsStore = usePlaylistsStore();
const { connect: connectVisualizer } = useAudioVisualizer();
const { drawVisualizer } = useCanvasVisualizer();

const isInAnyPlaylist = computed(() => {
  return player.currentTrack.value
    ? playlistsStore.isTrackInAnyPlaylist(player.currentTrack.value.videoId)
    : false;
});

const isLyricsActive = computed(
  () => layoutStore.isRightSidebarOpen && layoutStore.rightSidebarMode === 'lyrics'
);

const isMobileLyricsActive = computed(() => layoutStore.isMobileLyricsOpen);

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

const {
  lyricsData,
  isLoading: lyricsLoading,
  isTranslating,
  translatedLanguage,
  fetchLyrics,
  translateLyrics,
  resetTranslation,
  getActiveLine
} = useLyrics();

watch(
  () => player.currentTrack.value,
  (track) => {
    if (track) fetchLyrics(track);
  },
  { immediate: true }
);

const currentTime = computed(() => player.currentTimeSeconds.value);
const activeLineIndex = computed(() => getActiveLine(currentTime.value));
const syncedLines = computed<LyricLine[]>(() => lyricsData.value?.synced ?? []);
const plainLyrics = computed<string | null>(() => lyricsData.value?.plain ?? null);
const hasSyncedLyrics = computed(() => syncedLines.value.length > 0);

const lyricsListRef = ref<HTMLElement | null>(null);
let autoScrollEnabled = true;
let scrollResumeTimer: ReturnType<typeof setTimeout> | null = null;
let isProgrammaticScroll = false;
let programmaticScrollTimer: ReturnType<typeof setTimeout> | null = null;

function scrollToActiveLine(instant = false) {
  const idx = activeLineIndex.value;
  if (idx < 0) return;
  nextTick(() => {
    const container = lyricsListRef.value;
    const el = container?.querySelector(`[data-line="${idx}"]`) as HTMLElement | null;
    if (el && container) {
      const containerRect = container.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const relativeTop = elRect.top - containerRect.top;
      const scrollPosition =
        container.scrollTop + relativeTop - containerRect.height / 2 + elRect.height / 2;

      isProgrammaticScroll = true;
      if (programmaticScrollTimer) clearTimeout(programmaticScrollTimer);
      programmaticScrollTimer = setTimeout(() => {
        isProgrammaticScroll = false;
      }, 800);

      container.scrollTo({ top: scrollPosition, behavior: instant ? 'auto' : 'smooth' });
    }
  });
}

let initialScrollDone = false;

watch(activeLineIndex, () => {
  if (!autoScrollEnabled) return;
  scrollToActiveLine(!initialScrollDone);
  initialScrollDone = true;
});

watch(
  () => player.currentTrack.value?.videoId,
  () => {
    initialScrollDone = false;
  }
);

watch(
  isLyricsActive,
  (isActive) => {
    if (isActive) {
      initialScrollDone = false;
      autoScrollEnabled = true;
      if (scrollResumeTimer) clearTimeout(scrollResumeTimer);
      nextTick(() => scrollToActiveLine(true));
    }
  },
  { immediate: true }
);

watch(
  isMobileLyricsActive,
  (isActive) => {
    if (isActive) {
      initialScrollDone = false;
      autoScrollEnabled = true;
      if (scrollResumeTimer) clearTimeout(scrollResumeTimer);
      nextTick(() => scrollToActiveLine(true));
    }
  },
  { immediate: true }
);

function onLyricsScroll() {
  if (isProgrammaticScroll) return;
  autoScrollEnabled = false;
  if (scrollResumeTimer) clearTimeout(scrollResumeTimer);
  scrollResumeTimer = setTimeout(() => {
    autoScrollEnabled = true;
    scrollToActiveLine();
  }, 3000);
}

const previousVolume = ref(1);

const volumeIcon = computed(() => {
  if (player.volume.value === 0) return 'ph:speaker-slash-fill';
  if (player.volume.value < 0.3) return 'ph:speaker-low-fill';
  if (player.volume.value < 0.7) return 'ph:speaker-high-fill';
  return 'ph:speaker-high-fill';
});

function toggleMute() {
  if (player.volume.value > 0) {
    previousVolume.value = player.volume.value;
    player.setVolume(0);
  } else {
    player.setVolume(previousVolume.value);
  }
}

function onVolumeInput(event: Event) {
  const input = event.target as HTMLInputElement;
  player.setVolume(parseFloat(input.value));
}

const canvasRef = ref<HTMLCanvasElement | null>(null);
const containerRef = ref<HTMLElement | null>(null);
const playlistBtnRef = ref<HTMLElement | null>(null);
const mobilePlaylistBtnRef = ref<HTMLElement | null>(null);

const {
  isMorphing: isBarMorphing,
  isDocked: isBarDocked,
  sync: syncBarMorph,
  refresh: refreshBarMorph
} = usePlayerBarMorph(containerRef);

watch([() => player.currentTrack.value?.videoId, artistInsights], refreshBarMorph, {
  flush: 'post'
});

const {
  musicVideoUrl,
  isLoading: isMusicVideoLoading,
  fetchMusicVideo,
  resetMusicVideo
} = useMusicVideo();

const isVideoReady = ref(false);
const videoErrorRetries = ref(0);
let videoRetryTimer: number | null = null;
let lastVideoSeekAt = 0;
const MAX_VIDEO_RETRIES = 3;
const VIDEO_RETRY_DELAYS_MS = [1500, 3000, 5000];

function clearVideoRetryTimer() {
  if (videoRetryTimer !== null) {
    window.clearTimeout(videoRetryTimer);
    videoRetryTimer = null;
  }
}

function onVideoError() {
  const video = musicVideoRef.value;
  if (!video || !video.getAttribute('src')) return;
  isVideoReady.value = false;
  clearVideoRetryTimer();

  const track = player.currentTrack.value;
  if (videoErrorRetries.value < MAX_VIDEO_RETRIES && isMusicVideoMode.value && track) {
    const attempt = videoErrorRetries.value;
    const delay = VIDEO_RETRY_DELAYS_MS[attempt] ?? 5000;
    videoErrorRetries.value = attempt + 1;
    videoRetryTimer = window.setTimeout(() => {
      videoRetryTimer = null;
      if (!isMusicVideoMode.value || player.currentTrack.value?.videoId !== track.videoId) return;
      if (attempt === 0 && musicVideoRef.value && musicVideoUrl.value) {
        musicVideoRef.value.load();
      } else {
        resetMusicVideo();
        fetchMusicVideo(track);
      }
    }, delay);
    return;
  }

  resetMusicVideo();
}
const musicVideoRef = ref<HTMLVideoElement | null>(null);

function syncVideoWithAudio(force = false) {
  const video = musicVideoRef.value;
  if (!video) return;

  if (!force && (video.seeking || video.readyState < 2)) {
    return;
  }

  const audioTime = player.currentTimeSeconds.value;
  const targetTime =
    video.duration > 0 && audioTime >= video.duration ? audioTime % video.duration : audioTime;

  const diff = Math.abs(video.currentTime - targetTime);
  const threshold = force || !player.isPlaying.value ? 0.05 : 1.0;

  if (diff > threshold) {
    const now = Date.now();
    if (force || now - lastVideoSeekAt >= 2000) {
      lastVideoSeekAt = now;
      video.currentTime = targetTime;
    }
  }

  const rate = player.audioElement.value?.playbackRate || 1;
  if (video.playbackRate !== rate) {
    video.playbackRate = rate;
  }
}

function onVideoLoadedMetadata() {
  syncVideoWithAudio(true);
  if (player.isPlaying.value) {
    musicVideoRef.value?.play().catch(() => {});
  } else {
    musicVideoRef.value?.pause();
  }
}

function onVideoCanPlay() {
  isVideoReady.value = true;
  syncVideoWithAudio(true);
  if (player.isPlaying.value && musicVideoRef.value?.paused) {
    musicVideoRef.value?.play().catch(() => {});
  }
}

function onVideoPlaying() {
  isVideoReady.value = true;
  videoErrorRetries.value = 0;
  clearVideoRetryTimer();
  syncVideoWithAudio(false);
}

watch(
  () => player.currentTrack.value,
  (track) => {
    isVideoReady.value = false;
    videoErrorRetries.value = 0;
    lastVideoSeekAt = 0;
    clearVideoRetryTimer();
    if (musicVideoRef.value) {
      musicVideoRef.value.pause();
      musicVideoRef.value.removeAttribute('src');
      musicVideoRef.value.load();
    }
    if (track) {
      if (layoutStore.minimalistBackgroundMode === 'musicvideo') {
        fetchMusicVideo(track);
      }
    } else {
      musicVideoUrl.value = null;
    }
  }
);

watch(musicVideoUrl, () => {
  isVideoReady.value = false;
});

watch(
  () => layoutStore.minimalistBackgroundMode,
  (mode) => {
    if (mode === 'musicvideo' && player.currentTrack.value) {
      isVideoReady.value = false;
      fetchMusicVideo(player.currentTrack.value);
    }
  },
  { immediate: true }
);

watch(
  () => layoutStore.isMinimalistView,
  (isOpen) => {
    if (
      isOpen &&
      layoutStore.minimalistBackgroundMode === 'musicvideo' &&
      player.currentTrack.value
    ) {
      fetchMusicVideo(player.currentTrack.value);
    }
  },
  { immediate: true }
);

watch(
  () => player.isPlaying.value,
  (playing) => {
    const video = musicVideoRef.value;
    if (!video) return;
    if (playing) {
      syncVideoWithAudio(true);
      video.play().catch(() => {});
    } else {
      video.pause();
      syncVideoWithAudio(true);
    }
  }
);

watch(currentTime, () => {
  syncVideoWithAudio();
});

watch(
  () => player.audioElement.value?.playbackRate,
  (rate) => {
    if (musicVideoRef.value && rate) {
      musicVideoRef.value.playbackRate = rate;
    }
  }
);

const isMusicVideoMode = computed(() => layoutStore.minimalistBackgroundMode === 'musicvideo');
const shouldShowMusicVideo = computed(
  () => isMusicVideoMode.value && Boolean(musicVideoUrl.value) && isVideoReady.value
);
const canAutoHideControls = computed(
  () => layoutStore.isMinimalistView && !layoutStore.isAddToPlaylistOpen
);
const shouldHideControls = computed(() => canAutoHideControls.value && isControlsIdle.value);

watch(
  shouldHideControls,
  (hidden) => {
    layoutStore.setMinimalistControlsHidden(hidden);
  },
  { immediate: true }
);

function getPlaylistBtnAnchor() {
  if (window.innerWidth <= 768 && mobilePlaylistBtnRef.value) {
    return mobilePlaylistBtnRef.value;
  }
  return playlistBtnRef.value;
}

function formatTime(seconds: number): string {
  if (!seconds || !isFinite(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function onSeekInput(event: Event) {
  const input = event.target as HTMLInputElement;
  player.seek(parseFloat(input.value));
}

let animId: number | null = null;
let dataArray = new Uint8Array(128);
const shouldDrawFrame = createFrameLimiter();
let primaryH = '250';
let primaryS = '80%';
let ro: ResizeObserver | null = null;

function syncThemeColors() {
  const s = getComputedStyle(document.documentElement);
  primaryH = s.getPropertyValue('--color-primary-h').trim() || '250';
  primaryS = s.getPropertyValue('--color-primary-s').trim() || '80%';
}

function handleResize() {
  const canvas = canvasRef.value;
  const wrap = containerRef.value;
  if (!canvas || !wrap) return;
  const { width, height } = wrap.getBoundingClientRect();
  const dpr = getCanvasPixelRatio();
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
}

const themeStore = useThemeStore();

const shouldAnimateMinimalistCanvas = computed(
  () => layoutStore.isMinimalistView && !shouldShowMusicVideo.value && player.isPlaying.value
);

function stopMinimalistCanvas() {
  if (animId !== null) {
    cancelAnimationFrame(animId);
    animId = null;
  }
}

function syncMinimalistCanvas() {
  if (
    shouldAnimateMinimalistCanvas.value &&
    (typeof document === 'undefined' || !document.hidden)
  ) {
    if (animId === null) {
      animId = requestAnimationFrame(drawFrame);
    }
  } else {
    stopMinimalistCanvas();
  }
}

function drawFrame(now: number) {
  if (
    !shouldAnimateMinimalistCanvas.value ||
    (typeof document !== 'undefined' && document.hidden)
  ) {
    stopMinimalistCanvas();
    return;
  }

  if (!shouldDrawFrame(now)) {
    animId = requestAnimationFrame(drawFrame);
    return;
  }

  const canvas = canvasRef.value;
  if (!canvas) {
    animId = requestAnimationFrame(drawFrame);
    return;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    animId = requestAnimationFrame(drawFrame);
    return;
  }

  const audio1 = player.audioElement1.value;
  const audio2 = player.audioElement2.value;
  if (audio1 && audio2) {
    const analyser = connectVisualizer(audio1, audio2, player.volume.value);
    if (analyser) {
      if (dataArray.length !== analyser.frequencyBinCount) {
        dataArray = new Uint8Array(analyser.frequencyBinCount);
      }
      analyser.getByteFrequencyData(dataArray);
    }
  }

  const W = canvas.width;
  const H = canvas.height;
  const time = performance.now();

  const bassScale = drawVisualizer({
    ctx,
    width: W,
    height: H,
    dataArray,
    style: layoutStore.visualizerStyle,
    primaryH,
    primaryS,
    time
  });

  if (containerRef.value) {
    containerRef.value.style.setProperty('--bass-scale', bassScale.toString());
  }

  animId = requestAnimationFrame(drawFrame);
}

watch(shouldAnimateMinimalistCanvas, () => {
  syncMinimalistCanvas();
});

onMounted(() => {
  syncThemeColors();
  handleResize();
  ro = new ResizeObserver(() => {
    handleResize();
    refreshBarMorph();
  });
  if (containerRef.value) {
    ro.observe(containerRef.value);
  }
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('visibilitychange', syncMinimalistCanvas);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('mousemove', onUserActivity, { passive: true });
  window.addEventListener('mousedown', onUserActivity, { passive: true });
  window.addEventListener('keydown', onUserActivity, { passive: true });
  if (musicVideoRef.value && musicVideoRef.value.readyState >= 3) {
    isVideoReady.value = true;
  }
  syncMinimalistCanvas();
});

onUnmounted(() => {
  stopMinimalistCanvas();
  clearVideoRetryTimer();
  if (ro) {
    ro.disconnect();
    ro = null;
  }
  if (scrollHintTimer !== null) {
    window.clearTimeout(scrollHintTimer);
    scrollHintTimer = null;
  }
  if (controlsIdleTimer !== null) {
    window.clearTimeout(controlsIdleTimer);
    controlsIdleTimer = null;
  }
  if (scrollResumeTimer) {
    clearTimeout(scrollResumeTimer);
    scrollResumeTimer = null;
  }
  if (programmaticScrollTimer) {
    clearTimeout(programmaticScrollTimer);
    programmaticScrollTimer = null;
  }
  document.removeEventListener('fullscreenchange', onFullscreenChange);
  document.removeEventListener('visibilitychange', syncMinimalistCanvas);
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('mousemove', onUserActivity);
  window.removeEventListener('mousedown', onUserActivity);
  window.removeEventListener('keydown', onUserActivity);
  layoutStore.setMinimalistControlsHidden(false);
  exitNativeFullscreen().catch(() => {});
});

watch(
  () => [themeStore.themeId, themeStore.currentCustomPalette],
  () => {
    nextTick(() => {
      syncThemeColors();
    });
  }
);

function onFullscreenChange() {
  if (!isDesktopTauri.value) {
    isNativeFullscreen.value = Boolean(document.fullscreenElement);
  }
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape' && isNativeFullscreen.value && layoutStore.isMinimalistView) {
    exitNativeFullscreen().catch(() => {});
  }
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
  } else if (containerRef.value?.requestFullscreen) {
    await containerRef.value.requestFullscreen();
    isNativeFullscreen.value = true;
  }
}

async function exitNativeFullscreen(): Promise<void> {
  if (isDesktopTauri.value) {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    const appWindow = getCurrentWindow();
    if (await appWindow.isFullscreen()) {
      await appWindow.setFullscreen(false);
    }
    isNativeFullscreen.value = false;
    return;
  }

  if (document.fullscreenElement) {
    await document.exitFullscreen();
  }
  isNativeFullscreen.value = false;
}

function closeMinimalistView() {
  exitNativeFullscreen().catch(() => {});
  layoutStore.toggleMinimalistView();
}

function showScrollHintBriefly() {
  if (containerRef.value && containerRef.value.scrollTop > 40) {
    isScrollHintVisible.value = false;
    return;
  }
  isScrollHintVisible.value = true;
  if (scrollHintTimer !== null) {
    window.clearTimeout(scrollHintTimer);
  }
  scrollHintTimer = window.setTimeout(() => {
    isScrollHintVisible.value = false;
    scrollHintTimer = null;
  }, 2500);
}

function resetControlsIdleTimer() {
  if (controlsIdleTimer !== null) {
    window.clearTimeout(controlsIdleTimer);
    controlsIdleTimer = null;
  }
  isControlsIdle.value = false;
  if (!canAutoHideControls.value || isHoveringControls.value) return;
  controlsIdleTimer = window.setTimeout(() => {
    isControlsIdle.value = true;
    controlsIdleTimer = null;
  }, 2500);
}

function onUserActivity() {
  showScrollHintBriefly();
  resetControlsIdleTimer();
}

function onControlsMouseEnter() {
  isHoveringControls.value = true;
  isControlsIdle.value = false;
  if (controlsIdleTimer !== null) {
    window.clearTimeout(controlsIdleTimer);
    controlsIdleTimer = null;
  }
}

function onControlsMouseLeave() {
  isHoveringControls.value = false;
  resetControlsIdleTimer();
}

watch(
  canAutoHideControls,
  () => {
    resetControlsIdleTimer();
  },
  { immediate: true }
);

function pauseScrollHintHide() {
  if (scrollHintTimer !== null) {
    window.clearTimeout(scrollHintTimer);
    scrollHintTimer = null;
  }
  if (controlsIdleTimer !== null) {
    window.clearTimeout(controlsIdleTimer);
    controlsIdleTimer = null;
  }
}

function onVisualizerScroll() {
  isControlsIdle.value = false;
  syncBarMorph();
  if (containerRef.value && containerRef.value.scrollTop > 40) {
    isScrollHintVisible.value = false;
    pauseScrollHintHide();
    return;
  }
  resetControlsIdleTimer();
}

function scrollToPlayer(): void {
  containerRef.value?.scrollTo({ top: 0, behavior: 'smooth' });
}

function scrollToInsights() {
  if (!containerRef.value) return;
  containerRef.value.scrollTo({
    top: containerRef.value.clientHeight,
    behavior: 'smooth'
  });
}
</script>

<template>
  <Transition name="fade">
    <div
      v-if="layoutStore.isMinimalistView"
      ref="containerRef"
      class="minimalist-view"
      data-theme="black"
      :style="themeStore.darkSurfaceVariables"
      :class="{ 'minimalist-view--controls-hidden': shouldHideControls }"
      role="region"
      :aria-label="$t('player.minimalistView')"
      @mousemove.passive="onUserActivity"
      @touchstart.passive="onUserActivity"
      @scroll.passive="onVisualizerScroll">
      <div class="minimalist-view__backdrop" aria-hidden="true">
        <img
          v-if="player.currentTrack.value?.thumbnailUrl"
          :src="resizeImageUrl(player.currentTrack.value.thumbnailUrl, IMAGE_SIZE.thumb)"
          class="minimalist-view__bg"
          alt=""
          aria-hidden="true"
          width="1920"
          height="1080"
          fetchpriority="high" />
        <video
          v-if="isMusicVideoMode && musicVideoUrl"
          ref="musicVideoRef"
          :key="musicVideoUrl"
          :src="musicVideoUrl"
          class="minimalist-view__music-video"
          :class="{ 'minimalist-view__music-video--ready': isVideoReady }"
          aria-hidden="true"
          loop
          muted
          playsinline
          preload="auto"
          @loadedmetadata="onVideoLoadedMetadata"
          @canplay="onVideoCanPlay"
          @playing="onVideoPlaying"
          @error="onVideoError" />
        <div
          v-if="isMusicVideoMode && (isMusicVideoLoading || (musicVideoUrl && !isVideoReady))"
          class="minimalist-view__music-video-loading">
          <AppSpinner size="lg" />
        </div>
        <canvas
          v-show="!shouldShowMusicVideo"
          ref="canvasRef"
          class="minimalist-view__canvas"
          aria-hidden="true"></canvas>
      </div>

      <div class="minimalist-view__overlay">
        <div
          class="minimalist-view__top-bar"
          @mouseenter="onControlsMouseEnter"
          @mouseleave="onControlsMouseLeave">
          <div class="minimalist-view__top-left">
            <button
              v-if="isLyricsActive || layoutStore.isMobileLyricsOpen"
              class="minimalist-view__translate-btn"
              :class="{ 'minimalist-view__translate-btn--active': translatedLanguage }"
              :disabled="isTranslating || !lyricsData"
              :data-tooltip="
                translatedLanguage ? $t('player.showOriginal') : $t('player.translateToHu')
              "
              data-tooltip-position="bottom"
              :aria-label="
                translatedLanguage ? $t('player.showOriginal') : $t('player.translateToHu')
              "
              @click.stop="translatedLanguage ? resetTranslation() : translateLyrics('hu')">
              <AppSpinner v-if="isTranslating" size="sm" />
              <AppIcon v-else :name="translatedLanguage ? 'ph:arrow-u-up-left' : 'ph:translate'" />
            </button>
          </div>

          <div class="minimalist-view__controls">
            <BackgroundModeSelector
              :model-value="layoutStore.minimalistBackgroundMode"
              @update:model-value="layoutStore.setMinimalistBackgroundMode" />

            <button
              type="button"
              class="minimalist-view__close"
              :data-tooltip="
                isNativeFullscreen ? $t('player.exitFullscreen') : $t('player.enterFullscreen')
              "
              data-tooltip-position="bottom"
              :aria-label="
                isNativeFullscreen ? $t('player.exitFullscreen') : $t('player.enterFullscreen')
              "
              @click="toggleNativeFullscreen">
              <AppIcon :name="isNativeFullscreen ? 'ph:corners-in-bold' : 'ph:corners-out-bold'" />
            </button>

            <button
              class="minimalist-view__close"
              :data-tooltip="$t('player.closeMinimalistView')"
              data-tooltip-position="bottom"
              :aria-label="$t('player.closeMinimalistView')"
              @click="closeMinimalistView">
              <AppIcon name="ph:x-bold" />
            </button>
          </div>
        </div>

        <div
          v-if="isLyricsActive || isMobileLyricsActive"
          class="minimalist-view__lyrics-container">
          <div
            v-if="
              lyricsLoading ||
              (player.currentTrack.value &&
                lyricsData?.trackId !== player.currentTrack.value.videoId)
            "
            class="minimalist-view__lyrics-loading">
            <AppSpinner size="lg" />
          </div>
          <div
            v-else-if="hasSyncedLyrics"
            ref="lyricsListRef"
            class="minimalist-view__lyrics-list"
            tabindex="0"
            role="region"
            :aria-label="`${$t('player.minimalistView')} — ${$t('player.lyrics')}`"
            @scroll.passive="onLyricsScroll">
            <p
              v-for="(line, idx) in syncedLines"
              :key="idx"
              :data-line="idx"
              class="minimalist-view__lyric-line"
              :class="{ 'minimalist-view__lyric-line--active': idx === activeLineIndex }"
              @click.stop="player.seek(line.time)">
              <span class="minimalist-view__lyric-text">{{ line.text }}</span>
              <span v-if="line.translatedText" class="minimalist-view__lyric-translated">
                {{ line.translatedText }}
              </span>
            </p>
          </div>
          <div v-else-if="plainLyrics" class="minimalist-view__lyrics-plain">
            <p class="minimalist-view__unsync-badge">
              <AppIcon name="ph:warning" />
              {{ $t('player.lyricsNotSynced') }}
            </p>
            <p class="minimalist-view__plain-text">{{ plainLyrics }}</p>
            <p v-if="lyricsData?.translatedPlain" class="minimalist-view__plain-translated">
              {{ lyricsData.translatedPlain }}
            </p>
          </div>
          <div v-else-if="!player.currentTrack.value" class="minimalist-view__lyrics-empty">
            <AppIcon name="ph:music-notes-duotone" />
            <p>{{ $t('player.noTrack') }}</p>
          </div>
          <div v-else class="minimalist-view__lyrics-empty">
            <AppIcon name="ph:file-x-duotone" />
            <p>{{ $t('player.lyricsNotFound') }}</p>
          </div>
        </div>

        <div
          v-if="player.currentTrack.value && !(isLyricsActive || isMobileLyricsActive)"
          class="minimalist-view__mobile-info"
          @mouseenter="onControlsMouseEnter"
          @mouseleave="onControlsMouseLeave">
          <img
            v-if="player.currentTrack.value.thumbnailUrl"
            :src="resizeImageUrl(player.currentTrack.value.thumbnailUrl, IMAGE_SIZE.cover)"
            class="minimalist-view__thumbnail"
            alt="Thumbnail"
            width="180"
            height="180"
            fetchpriority="high" />
          <div class="minimalist-view__text">
            <div class="minimalist-view__title" :title="player.currentTrack.value.title">
              {{ player.currentTrack.value.title }}
            </div>
            <AppTrackArtists
              :track="player.currentTrack.value"
              class="minimalist-view__artist"
              @click.capture="closeMinimalistView" />
          </div>
          <div class="minimalist-view__track-actions">
            <button
              ref="mobilePlaylistBtnRef"
              class="minimalist-view__action-btn"
              :data-tooltip="
                isInAnyPlaylist ? $t('playlists.inPlaylist') : $t('playlists.addToPlaylist')
              "
              :aria-label="$t('playlists.addToPlaylist')"
              @click.stop="layoutStore.toggleAddToPlaylist()">
              <AppIcon v-if="isInAnyPlaylist" name="ph:check-circle-fill" class="text-success" />
              <AppIcon v-else name="ph:plus-circle" />
            </button>
            <OfflineDownloadButton :track="player.currentTrack.value" size="sm" />
          </div>
        </div>

        <div
          class="minimalist-view__bottom-bar"
          :class="{
            'minimalist-view__bottom-bar--morphing': isBarMorphing,
            'minimalist-view__bottom-bar--docked': isBarDocked
          }"
          data-morph-source="bar"
          @mouseenter="onControlsMouseEnter"
          @mouseleave="onControlsMouseLeave">
          <div v-if="player.currentTrack.value" class="minimalist-view__info">
            <img
              v-if="player.currentTrack.value.thumbnailUrl"
              :src="resizeImageUrl(player.currentTrack.value.thumbnailUrl, IMAGE_SIZE.thumb)"
              class="minimalist-view__thumbnail"
              data-morph-source="cover"
              alt="Thumbnail"
              width="180"
              height="180"
              fetchpriority="high" />
            <div class="minimalist-view__text">
              <div
                class="minimalist-view__title"
                data-morph-source="title"
                :title="player.currentTrack.value.title">
                {{ player.currentTrack.value.title }}
              </div>
              <AppTrackArtists
                :track="player.currentTrack.value"
                class="minimalist-view__artist"
                data-morph-source="artist"
                @click.capture="closeMinimalistView" />
            </div>
            <div class="minimalist-view__track-actions">
              <button
                ref="playlistBtnRef"
                class="minimalist-view__action-btn"
                :data-tooltip="
                  isInAnyPlaylist ? $t('playlists.inPlaylist') : $t('playlists.addToPlaylist')
                "
                :aria-label="$t('playlists.addToPlaylist')"
                @click.stop="layoutStore.toggleAddToPlaylist()">
                <AppIcon v-if="isInAnyPlaylist" name="ph:check-circle-fill" class="text-success" />
                <AppIcon v-else name="ph:plus-circle" />
              </button>
              <OfflineDownloadButton :track="player.currentTrack.value" size="sm" />
            </div>
          </div>
          <div v-else class="minimalist-view__info"></div>

          <div class="minimalist-view__playback">
            <div class="minimalist-view__playback-buttons">
              <button
                class="minimalist-view__action-btn"
                :class="{
                  'minimalist-view__action-btn--active': player.playbackOrder.value === 'random'
                }"
                :data-tooltip="$t('player.shuffle')"
                :aria-label="$t('player.shuffle')"
                :disabled="player.isRemote.value"
                @click.stop="player.toggleShuffle()">
                <AppIcon name="ph:shuffle" />
              </button>
              <button
                class="minimalist-view__playback-btn"
                :disabled="!player.currentTrack.value || player.isLocked.value"
                :data-tooltip="$t('player.prev')"
                :aria-label="$t('player.prev')"
                @click.stop="player.playPrev()">
                <AppIcon name="ph:skip-back-fill" />
              </button>
              <button
                class="minimalist-view__playback-btn minimalist-view__playback-btn--play"
                data-morph-source="play"
                :disabled="!player.currentTrack.value || player.isPlayLocked.value"
                :data-tooltip="player.isPlaying.value ? $t('player.pause') : $t('player.play')"
                :aria-label="player.isPlaying.value ? $t('player.pause') : $t('player.play')"
                @click.stop="player.togglePlay()">
                <AppSpinner v-if="player.isLoading.value" size="sm" />
                <AppIcon v-else :name="player.isPlaying.value ? 'ph:pause-fill' : 'ph:play-fill'" />
              </button>
              <button
                class="minimalist-view__playback-btn"
                :disabled="!player.currentTrack.value || player.isLocked.value"
                :data-tooltip="$t('player.next')"
                :aria-label="$t('player.next')"
                @click.stop="player.playNext()">
                <AppIcon name="ph:skip-forward-fill" />
              </button>
              <button
                class="minimalist-view__action-btn"
                :class="{
                  'minimalist-view__action-btn--active': player.repeatMode.value !== 'off'
                }"
                :data-tooltip="$t('player.repeat')"
                :aria-label="$t('player.repeat')"
                :disabled="player.isRemote.value"
                @click.stop="player.toggleRepeat()">
                <AppIcon
                  :name="player.repeatMode.value === 'one' ? 'ph:repeat-once' : 'ph:repeat'" />
              </button>
            </div>

            <div class="minimalist-view__progress">
              <span class="minimalist-view__time">
                {{ formatTime(player.currentTimeSeconds.value) }}
              </span>
              <div class="minimalist-view__slider-wrap">
                <input
                  v-if="player.currentTrack.value"
                  class="minimalist-view__slider minimalist-view__slider--seek"
                  type="range"
                  min="0"
                  :max="player.durationSeconds.value || 1"
                  :value="player.currentTimeSeconds.value"
                  step="any"
                  :aria-label="$t('player.seek')"
                  :style="{
                    '--progress':
                      (player.currentTimeSeconds.value / (player.durationSeconds.value || 1)) *
                        100 +
                      '%',
                    '--progress-ratio':
                      player.currentTimeSeconds.value / (player.durationSeconds.value || 1)
                  }"
                  @input="onSeekInput" />
                <div
                  v-if="
                    playerStore.sponsorBlockEnabled &&
                    player.durationSeconds.value > 0 &&
                    sponsorSegments.length > 0
                  "
                  class="minimalist-view__sponsor-segments">
                  <div
                    v-for="(seg, idx) in sponsorSegments"
                    :key="idx"
                    class="minimalist-view__sponsor-segment"
                    :style="{
                      left: `${(seg[0] / player.durationSeconds.value) * 100}%`,
                      width: `${((seg[1] - seg[0]) / player.durationSeconds.value) * 100}%`
                    }" />
                </div>
                <AppSkeleton
                  v-if="!player.currentTrack.value"
                  height="4px"
                  class="minimalist-view__slider--seek" />
              </div>
              <span class="minimalist-view__time">
                {{ formatTime(player.durationSeconds.value) }}
              </span>
            </div>
          </div>

          <div class="minimalist-view__right-controls">
            <button
              v-if="isDesktopTauri"
              class="minimalist-view__action-btn"
              :data-tooltip="$t('core.miniPlayer')"
              :aria-label="$t('core.miniPlayer')"
              @click.stop="layoutStore.toggleMiniPlayer()">
              <AppIcon name="ph:picture-in-picture-fill" />
            </button>
            <SleepTimerButton />
            <button
              class="minimalist-view__action-btn"
              :class="{ 'minimalist-view__action-btn--active': player.isKaraoke.value }"
              :data-tooltip="$t('player.karaokeMode')"
              :aria-label="$t('player.karaokeMode')"
              @click.stop="player.toggleKaraoke()">
              <AppIcon name="ph:magic-wand" />
            </button>
            <button
              class="minimalist-view__action-btn"
              :class="{
                'minimalist-view__action-btn--active':
                  isLyricsActive || layoutStore.isMobileLyricsOpen
              }"
              :data-tooltip="$t('player.lyrics')"
              :aria-label="$t('player.lyrics')"
              @click.stop="toggleLyrics()">
              <AppIcon name="ph:microphone-stage" />
            </button>

            <div class="minimalist-view__volume">
              <button
                class="minimalist-view__action-btn"
                :data-tooltip="$t('player.mute')"
                :aria-label="$t('player.mute')"
                @click.stop="toggleMute()">
                <AppIcon :name="volumeIcon" />
              </button>
              <input
                v-if="player.currentTrack.value"
                class="minimalist-view__slider"
                type="range"
                min="0"
                max="1"
                :value="player.volume.value"
                step="0.01"
                :aria-label="$t('player.volume')"
                :style="{
                  '--progress': player.volume.value * 100 + '%',
                  '--progress-ratio': player.volume.value
                }"
                @input.stop="onVolumeInput" />
            </div>
          </div>
        </div>

        <button
          v-if="player.currentTrack.value && (artistInsights.length > 0 || isArtistInsightsLoading)"
          type="button"
          class="minimalist-view__scroll-hint"
          :class="{ 'minimalist-view__scroll-hint--visible': isScrollHintVisible }"
          @mouseenter="pauseScrollHintHide"
          @mouseleave="showScrollHintBriefly"
          @click="scrollToInsights">
          <span>{{ $t('player.artistInsights.scrollHint') }}</span>
          <AppIcon name="ph:caret-down-bold" />
        </button>
      </div>

      <FullscreenArtistInsights
        v-if="player.currentTrack.value && artistInsights.length > 0"
        :artists="artistInsights"
        @back="scrollToPlayer"
        @navigate="closeMinimalistView" />
    </div>
  </Transition>
  <AddToPlaylistPopup
    v-if="
      layoutStore.isMinimalistView && layoutStore.isAddToPlaylistOpen && player.currentTrack.value
    "
    :track="{
      videoId: player.currentTrack.value?.videoId || '',
      title: player.currentTrack.value?.title || '',
      artist: player.currentTrack.value?.artist || '',
      thumbnailUrl: player.currentTrack.value?.thumbnailUrl || '',
      durationMs: (player.currentTrack.value?.durationSeconds || 0) * 1000
    }"
    :anchor="getPlaylistBtnAnchor()"
    @close="layoutStore.closeAddToPlaylist()" />
</template>

<style scoped lang="scss">
.minimalist-view {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background-color: var(--color-bg);
  color: var(--color-text-primary);
  display: block;
  overflow-y: auto;
  overflow-x: hidden;
  scroll-behavior: smooth;
  scrollbar-width: none;
  --bass-scale: 1;

  &::-webkit-scrollbar {
    display: none;
  }

  &__backdrop {
    position: fixed;
    inset: 0;
    z-index: 0;
    pointer-events: none;
    overflow: hidden;
  }

  &__bg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: blur(48px) brightness(0.25) saturate(1.5);
    transform: scale(1.2);
    z-index: 0;
  }

  &__lyrics-container {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    z-index: 1;
    padding: calc(60px + var(--safe-area-top, 0px)) 20px 100px 20px;
    pointer-events: none;
    background: rgba(0, 0, 0, 0.6);
    backdrop-filter: blur(24px);
    -webkit-backdrop-filter: blur(24px);
  }

  &__lyrics-list {
    width: 100%;
    max-width: 1000px;
    height: 100%;
    overflow-y: auto;
    overflow-x: hidden;
    pointer-events: auto;
    display: flex;
    flex-direction: column;
    gap: 2rem;
    padding: 30vh 4rem;
    scrollbar-width: none;

    @media (max-width: 768px) {
      padding: 30vh 2rem;
    }

    &::-webkit-scrollbar {
      display: none;
    }

    mask-image: linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%);
    -webkit-mask-image: linear-gradient(
      to bottom,
      transparent 0%,
      black 15%,
      black 85%,
      transparent 100%
    );
  }

  &__lyric-line {
    font-size: 2.5rem;
    font-weight: 800;
    color: rgba(255, 255, 255, 0.65);
    text-align: center;
    margin: 0;
    cursor: pointer;
    transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
    transform-origin: center;
    text-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    word-break: break-word;
    overflow-wrap: break-word;

    &:hover {
      color: rgba(255, 255, 255, 0.8);
    }

    &--active {
      color: white;
      text-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
    }

    @media (max-width: 768px) {
      font-size: 1.75rem;
    }
  }

  &__lyric-text {
    display: block;
  }

  &__lyric-translated {
    display: block;
    font-size: 1.4rem;
    font-weight: 600;
    color: var(--color-primary);
    margin-top: 0.35rem;
    text-shadow: 0 2px 10px rgba(0, 0, 0, 0.4);

    @media (max-width: 768px) {
      font-size: 1.15rem;
    }
  }

  body.audio-reactive-lyrics &__lyric-line--active {
    transform: scale(calc(1 + var(--audio-bass, 0) * 0.15));
    text-shadow: 0 0 calc(10px + var(--audio-bass, 0) * 30px)
      hsla(
        var(--color-primary-h),
        var(--color-primary-s),
        50%,
        calc(0.3 + var(--audio-bass, 0) * 0.7)
      );
    transition:
      transform 0.05s ease-out,
      text-shadow 0.05s ease-out;
  }

  &__lyrics-plain {
    pointer-events: auto;
    width: 100%;
    max-width: 800px;
    height: 100%;
    overflow-y: auto;
    text-align: center;
    color: rgba(255, 255, 255, 0.8);
    font-size: 1.5rem;
    line-height: 2;
    padding: 20vh 0;
    mask-image: linear-gradient(to bottom, transparent, black 10%, black 90%, transparent);
    -webkit-mask-image: linear-gradient(to bottom, transparent, black 10%, black 90%, transparent);

    p {
      margin: 0;
      white-space: pre-line;
    }
  }

  &__plain-translated {
    display: block;
    font-size: 1.4rem;
    line-height: 2;
    color: var(--color-primary);
    margin-top: 1.5rem;
  }

  &__unsync-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 1rem;
    background: rgba(255, 255, 255, 0.1);
    padding: 0.5rem 1rem;
    border-radius: 100px;
    margin-bottom: 2rem;
  }

  &__lyrics-loading,
  &__lyrics-empty {
    color: rgba(255, 255, 255, 0.5);
    font-size: 1.5rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
  }

  &__canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    z-index: 1;
    // Add a slight pulse effect to the canvas container itself based on bass
    transform: scale(calc(1 + (var(--bass-scale) - 1) * 0.05));
    transition: transform 0.1s ease-out;
  }

  &__overlay {
    position: relative;
    width: 100%;
    height: 100dvh;
    min-height: 100dvh;
    box-sizing: border-box;
    z-index: 2;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 2rem;
    pointer-events: none;

    &::before {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(
        to top,
        rgba(0, 0, 0, 0.8) 0%,
        transparent 30%,
        transparent 80%,
        rgba(0, 0, 0, 0.4) 100%
      );
      pointer-events: none;
      transition: opacity 0.45s cubic-bezier(0.22, 1, 0.36, 1);
    }

    html.is-tauri & {
      padding-top: calc(2rem + var(--titlebar-height, 32px));
    }

    @media (max-width: 768px) {
      padding-top: calc(1rem + var(--safe-area-top, 0px));
      padding-bottom: 1rem;
      padding-left: 1rem;
      padding-right: 1rem;
    }
  }

  &--controls-hidden {
    cursor: none;

    .minimalist-view__overlay::before {
      opacity: 0;
    }

    .minimalist-view__top-bar {
      opacity: 0;
      transform: translateY(-12px);
      pointer-events: none;
    }

    .minimalist-view__bottom-bar {
      opacity: 0;
      transform: translateY(14px);
      pointer-events: none;
    }

    .minimalist-view__mobile-info {
      opacity: 0;
      transform: translateY(10px);
      pointer-events: none;
    }
  }

  &__scroll-hint {
    pointer-events: none;
    position: absolute;
    right: 2rem;
    bottom: 2.25rem;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.4rem 0.9rem;
    border-radius: 9999px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    background: rgba(0, 0, 0, 0.45);
    backdrop-filter: blur(10px);
    color: rgba(255, 255, 255, 0.82);
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
    z-index: 12;
    opacity: 0;
    transform: translateY(10px);
    transition:
      opacity 0.45s cubic-bezier(0.22, 1, 0.36, 1),
      transform 0.45s cubic-bezier(0.22, 1, 0.36, 1),
      color 0.2s,
      background 0.2s;

    &--visible {
      opacity: 1;
      transform: translateY(0);
      pointer-events: auto;
    }

    &:hover {
      color: white;
      background: rgba(255, 255, 255, 0.16);
      transform: translateY(2px);
    }

    @media (max-width: 1720px) {
      bottom: 8.25rem;
    }

    @media (max-width: 960px) {
      bottom: 10.5rem;
    }

    @media (max-width: 768px) {
      right: 1rem;
      bottom: 12.5rem;
      padding: 0.35rem 0.75rem;
      font-size: 0.72rem;
    }
  }

  &__top-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    position: relative;
    z-index: 10;
    transition:
      opacity 0.45s cubic-bezier(0.22, 1, 0.36, 1),
      transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
  }

  &__top-left {
    pointer-events: auto;
    display: flex;
    align-items: center;
  }

  &__translate-btn {
    background: rgba(255, 255, 255, 0.1);
    border: none;
    color: white;
    width: 48px;
    height: 48px;
    border-radius: var(--radius-play);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
    cursor: pointer;
    backdrop-filter: blur(8px);
    transition:
      background 0.2s,
      color 0.2s,
      box-shadow 0.2s;

    &:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.2);
    }

    &:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    &--active {
      background: rgba(var(--color-primary-h), var(--color-primary-s), 50%, 0.8);
      box-shadow: 0 0 12px rgba(var(--color-primary-h), var(--color-primary-s), 50%, 0.5);

      &:hover:not(:disabled) {
        background: rgba(var(--color-primary-h), var(--color-primary-s), 50%, 1);
      }
    }
  }

  &__controls {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 0.65rem;
    position: relative;
    z-index: 10;
  }

  &__close {
    background: rgba(255, 255, 255, 0.1);
    border: none;
    color: white;
    width: 48px;
    height: 48px;
    border-radius: var(--radius-play);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 24px;
    cursor: pointer;
    backdrop-filter: blur(8px);
    transition: background 0.2s;

    &:hover {
      background: rgba(255, 255, 255, 0.2);
    }
  }

  &__bottom-bar {
    display: grid;
    grid-template-areas: 'info playback right';
    grid-template-columns: minmax(180px, 1fr) minmax(260px, 380px) auto;
    align-items: center;
    gap: 1rem;
    pointer-events: auto;
    width: calc(100% - 4rem);
    max-width: 960px;
    margin: 0 auto;
    position: relative;
    z-index: 10;

    background: rgba(0, 0, 0, 0.35);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 1.5rem;
    padding: 0.6rem 1.5rem;
    transition:
      opacity 0.45s cubic-bezier(0.22, 1, 0.36, 1),
      transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);

    @media (max-width: 1120px) {
      width: calc(100% - 2.5rem);
      padding: 0.6rem 1.25rem;
      gap: 0.75rem;
    }

    @media (max-width: 960px) {
      grid-template-areas:
        'info right'
        'playback playback';
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 0.75rem 1rem;
      padding: 0.85rem 1.25rem;
    }

    @media (max-width: 768px) {
      display: flex;
      flex-direction: column;
      gap: var(--space-5);
      width: 100%;
      margin: 0;
      padding: 0 var(--space-2);
      background: none;
      border: none;
      border-radius: 0;
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
    }
  }

  &__bottom-bar--morphing [data-morph-source] {
    visibility: hidden;
  }

  &__bottom-bar--docked {
    visibility: hidden;
  }

  &__mobile-info {
    display: none;

    @media (max-width: 768px) {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-content: center;
      align-items: center;
      gap: var(--space-6) var(--space-3);
      flex: 1;
      min-height: 0;
      padding: var(--space-4) var(--space-2);
      position: relative;
      z-index: 10;
      pointer-events: auto;
      transition:
        opacity 0.45s cubic-bezier(0.22, 1, 0.36, 1),
        transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);

      .minimalist-view__thumbnail {
        grid-column: 1 / -1;
        justify-self: center;
      }

      .minimalist-view__track-actions {
        gap: var(--space-3);
        font-size: 1.5rem;
      }
    }
  }

  &__info {
    grid-area: info;
    display: flex;
    align-items: center;
    gap: 1rem;
    min-width: 0;

    @media (max-width: 768px) {
      display: none;
    }
  }

  &__spacer {
    flex: 1;
    @media (max-width: 768px) {
      display: none;
    }
  }

  &__playback {
    grid-area: playback;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    width: 100%;

    @media (max-width: 960px) {
      justify-self: center;
      max-width: 440px;
    }

    @media (max-width: 768px) {
      flex-direction: column-reverse;
      gap: var(--space-5);
      max-width: none;
    }
  }

  &__playback-buttons {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 1.25rem;

    @media (max-width: 768px) {
      justify-content: space-between;
      width: 100%;
      max-width: 420px;

      .minimalist-view__playback-btn {
        width: 48px;
        height: 48px;
        font-size: 28px;
      }

      .minimalist-view__playback-btn--play {
        width: 68px;
        height: 68px;
        font-size: 30px;
      }

      .minimalist-view__action-btn {
        width: 44px;
        height: 44px;
        font-size: 24px;
      }
    }
  }

  &__progress {
    display: flex;
    align-items: center;
    gap: 0.75rem;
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
    left: 0;
    right: 0;
    top: 50%;
    height: 4px;
    transform: translateY(-50%);
    pointer-events: none;
    border-radius: var(--radius-full);
    overflow: hidden;
  }

  &__sponsor-segment {
    position: absolute;
    top: 0;
    bottom: 0;
    background: rgba(0, 210, 130, 0.55);
    border-radius: 2px;
  }

  &__playback-btn {
    background: transparent;
    border: none;
    color: rgba(255, 255, 255, 0.8);
    font-size: 20px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s;

    &:hover:not(:disabled) {
      color: white;
      transform: scale(1.1);
    }

    &:disabled {
      opacity: 0.3;
      cursor: not-allowed;
    }

    &--play {
      font-size: 22px;
      width: 40px;
      height: 40px;
      background: var(--color-primary);
      color: var(--color-primary-foreground);
      --spinner-color: var(--color-primary-foreground);
      border-radius: var(--radius-play);

      :deep(.spinner) {
        color: currentColor;
      }

      &:hover:not(:disabled) {
        transform: scale(1.05);
        color: var(--color-primary-foreground);
      }
    }
  }

  &__thumbnail {
    width: 56px;
    height: 56px;
    border-radius: var(--radius-md);
    object-fit: cover;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4);
    flex-shrink: 0;

    @media (max-width: 768px) {
      width: min(100%, 46dvh);
      height: auto;
      aspect-ratio: 1;
      border-radius: var(--radius-lg);
      box-shadow: none;
    }
  }

  &__text {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    min-width: 0;

    @media (max-width: 768px) {
      gap: var(--space-1);
    }
  }

  &__track-actions {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    flex-shrink: 0;
  }

  &__action-btn {
    background: transparent;
    border: none;
    color: rgba(255, 255, 255, 0.6);
    font-size: 20px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s;
    padding: 0;

    &:hover:not(:disabled) {
      color: white;
      transform: scale(1.1);
    }

    &:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    &--active {
      color: var(--color-primary);
      text-shadow: 0 0 10px var(--color-primary-glow);
      position: relative;

      &::after {
        content: '';
        position: absolute;
        bottom: -6px;
        left: 50%;
        transform: translateX(-50%);
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background-color: var(--color-primary);
        box-shadow: 0 0 8px var(--color-primary-glow);
      }
    }
  }

  &__right-controls {
    grid-area: right;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
    min-width: 0;

    @media (max-width: 1120px) {
      gap: 0.25rem;
    }

    @media (max-width: 768px) {
      justify-content: space-between;
      width: 100%;
      max-width: 420px;
      flex: none;
    }
  }

  &__volume {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  &__slider {
    --thumb-offset-y: -5px;
    --thumb-offset-x: 0px;
    --thumb-width: 14px;
    --thumb-radius: 7px;
    -webkit-appearance: none;
    appearance: none;
    width: 100px;
    height: 4px;
    background: transparent;
    border-radius: var(--radius-full);
    outline: none;
    cursor: pointer;

    @media (max-width: 1120px) {
      width: 72px;
    }

    &--seek {
      width: 100%;
      flex: 1;
    }

    &::-webkit-slider-runnable-track {
      background: linear-gradient(
        to right,
        var(--color-primary)
          calc(
            var(--thumb-radius, 7px) + var(--progress-ratio, 0) * (100% - var(--thumb-width, 14px))
          ),
        rgba(255, 255, 255, 0.2)
          calc(
            var(--thumb-radius, 7px) + var(--progress-ratio, 0) * (100% - var(--thumb-width, 14px))
          )
      );
      border-radius: var(--radius-full);
      height: 4px;
    }

    &::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: 14px;
      height: 14px;
      margin-top: -5px !important;
      border-radius: 50%;
      background: white;
      cursor: pointer;
      box-shadow: 0 0 4px rgba(0, 0, 0, 0.5);
    }

    &::-moz-range-track {
      background: rgba(255, 255, 255, 0.2);
      border-radius: var(--radius-full);
      height: 4px;
    }

    &::-moz-range-progress {
      background: var(--color-primary);
      border-radius: var(--radius-full);
      height: 4px;
    }

    &::-moz-range-thumb {
      width: 14px;
      height: 14px;
      border: none;
      border-radius: 50%;
      background: white;
      cursor: pointer;
      box-shadow: 0 0 4px rgba(0, 0, 0, 0.5);
    }
  }

  &__title {
    font-size: 1.05rem;
    font-weight: 700;
    color: white;
    text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;

    @media (max-width: 768px) {
      font-size: 1.5rem;
      text-shadow: none;
      white-space: normal;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
    }
  }

  &__artist {
    font-size: 0.85rem;
    color: rgba(255, 255, 255, 0.8);
    text-shadow: 0 2px 4px rgba(0, 0, 0, 0.5);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;

    @media (max-width: 768px) {
      font-size: 1.15rem;
    }
  }

  &__music-video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    z-index: 1;
    opacity: 0;
    transition: opacity var(--transition-normal);

    &--ready {
      opacity: 1;
    }
  }

  &__music-video-loading {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.4);
    z-index: 2;
    backdrop-filter: blur(4px);
    pointer-events: none;
  }
}

.fade-enter-active,
.fade-leave-active {
  transition:
    opacity 0.5s ease,
    transform 0.5s cubic-bezier(0.16, 1, 0.3, 1);
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: scale(1.05);
}
</style>
