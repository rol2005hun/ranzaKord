<script setup lang="ts">
import { useMusicVideo } from '@/features/player/composables/useMusicVideo';
import { createFrameLimiter, getCanvasPixelRatio } from '@/utils/canvas';
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { LyricLine } from '@/features/player/types/sidebar.types';

const player = usePlayer();
const layoutStore = useLayoutStore();
const { t } = useI18n();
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
const { connect: connectVisualizer } = useAudioVisualizer();
const { drawVisualizer } = useCanvasVisualizer();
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

  const track = currentTrack.value;
  if (videoErrorRetries.value < MAX_VIDEO_RETRIES && isMusicVideoMode.value && track) {
    const attempt = videoErrorRetries.value;
    const delay = VIDEO_RETRY_DELAYS_MS[attempt] ?? 5000;
    videoErrorRetries.value = attempt + 1;
    videoRetryTimer = window.setTimeout(() => {
      videoRetryTimer = null;
      if (!isMusicVideoMode.value || currentTrack.value?.videoId !== track.videoId) return;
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

const isMusicVideoMode = computed(() => layoutStore.sidebarBackgroundMode === 'musicvideo');
const musicVideoRef = ref<HTMLVideoElement | null>(null);

const lyricsListRef = ref<HTMLElement | null>(null);
const isResizing = ref(false);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const vizWrapRef = ref<HTMLElement | null>(null);

const isHydrated = ref(false);

let animId: number | null = null;
let dataArray = new Uint8Array(128);
const shouldDrawFrame = createFrameLimiter();

function resizeCanvas() {
  const canvas = canvasRef.value;
  const wrap = vizWrapRef.value;
  if (!canvas || !wrap) return;
  const { width, height } = wrap.getBoundingClientRect();
  const dpr = getCanvasPixelRatio();
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
}

const themeStore = useThemeStore();

const shouldAnimateSidebarVisualizer = computed(() => {
  if (!isHydrated.value) return false;
  if (!player.isPlaying.value) return false;
  if (!layoutStore.isRightSidebarOpen || layoutStore.rightSidebarMode !== 'info') return false;
  if (layoutStore.isMinimalistView || layoutStore.isMiniPlayer) return false;
  if (isMusicVideoMode.value) return false;
  return true;
});

function stopSidebarVisualizer() {
  if (animId !== null) {
    cancelAnimationFrame(animId);
    animId = null;
  }
}

function drawFrame(now: number) {
  if (
    !shouldAnimateSidebarVisualizer.value ||
    (typeof document !== 'undefined' && document.hidden)
  ) {
    stopSidebarVisualizer();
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

  const primaryH = themeStore.currentCustomPalette?.primary.h.toString() || '250';
  const primaryS = (themeStore.currentCustomPalette?.primary.s.toString() || '80') + '%';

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

  if (vizWrapRef.value) {
    vizWrapRef.value.style.setProperty('--bass-scale', bassScale.toString());
  }

  animId = requestAnimationFrame(drawFrame);
}

function syncSidebarVisualizer() {
  if (
    shouldAnimateSidebarVisualizer.value &&
    (typeof document === 'undefined' || !document.hidden)
  ) {
    if (animId === null) {
      animId = requestAnimationFrame(drawFrame);
    }
  } else {
    stopSidebarVisualizer();
  }
}

watch(shouldAnimateSidebarVisualizer, () => {
  syncSidebarVisualizer();
});

let ro: ResizeObserver | null = null;
let activeResizeCleanup: (() => void) | null = null;

onMounted(() => {
  isHydrated.value = true;

  ro = new ResizeObserver(resizeCanvas);
  if (vizWrapRef.value) ro.observe(vizWrapRef.value);
  document.addEventListener('visibilitychange', syncSidebarVisualizer);
  nextTick(() => {
    resizeCanvas();
    syncSidebarVisualizer();
  });

  onUnmounted(() => {
    stopSidebarVisualizer();
    clearVideoRetryTimer();
    document.removeEventListener('visibilitychange', syncSidebarVisualizer);
    if (ro) ro.disconnect();
    if (scrollResumeTimer) clearTimeout(scrollResumeTimer);
    if (programmaticScrollTimer) clearTimeout(programmaticScrollTimer);
    if (activeResizeCleanup) activeResizeCleanup();
  });
});

watch(vizWrapRef, (el) => {
  if (ro) {
    if (el) {
      ro.observe(el);
      nextTick(() => resizeCanvas());
    } else {
      ro.disconnect();
    }
  }
});

const currentTrack = computed(() => (isHydrated.value ? player.currentTrack.value : null));
const currentTime = computed(() => (isHydrated.value ? player.currentTimeSeconds.value : 0));
const isPlaying = computed(() => (isHydrated.value ? player.isPlaying.value : false));

watch(
  currentTrack,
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
      fetchLyrics(track);
      if (layoutStore.sidebarBackgroundMode === 'musicvideo') {
        fetchMusicVideo(track);
      }
    } else {
      musicVideoUrl.value = null;
    }
  },
  { immediate: true }
);

watch(musicVideoUrl, () => {
  isVideoReady.value = false;
});

watch(
  () => layoutStore.sidebarBackgroundMode,
  (mode) => {
    if (mode === 'musicvideo' && currentTrack.value) {
      isVideoReady.value = false;
      fetchMusicVideo(currentTrack.value);
    }
  }
);

function syncVideoWithAudio(force = false) {
  const video = musicVideoRef.value;
  if (!video) return;

  if (!force && (video.seeking || video.readyState < 2)) {
    return;
  }

  const audioTime = currentTime.value;
  const targetTime =
    video.duration > 0 && audioTime >= video.duration ? audioTime % video.duration : audioTime;

  const diff = Math.abs(video.currentTime - targetTime);
  const threshold = force || !isPlaying.value ? 0.05 : 1.0;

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
  if (isPlaying.value) {
    musicVideoRef.value?.play().catch(() => {});
  } else {
    musicVideoRef.value?.pause();
  }
}

function onVideoCanPlay() {
  isVideoReady.value = true;
  syncVideoWithAudio(true);
  if (isPlaying.value && musicVideoRef.value?.paused) {
    musicVideoRef.value?.play().catch(() => {});
  }
}

function onVideoPlaying() {
  isVideoReady.value = true;
  videoErrorRetries.value = 0;
  clearVideoRetryTimer();
  syncVideoWithAudio(false);
}

watch(isPlaying, (playing) => {
  const video = musicVideoRef.value;
  if (!video) return;
  if (playing) {
    syncVideoWithAudio(true);
    video.play().catch(() => {});
  } else {
    video.pause();
    syncVideoWithAudio(true);
  }
});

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

const activeLineIndex = computed(() => getActiveLine(currentTime.value));

const syncedLines = computed<LyricLine[]>(() => lyricsData.value?.synced ?? []);
const plainLyrics = computed<string | null>(() => lyricsData.value?.plain ?? null);
const hasSyncedLyrics = computed(() => syncedLines.value.length > 0);
const hasAnyLyrics = computed(() => hasSyncedLyrics.value || !!plainLyrics.value);
const canTranslate = computed(
  () =>
    layoutStore.rightSidebarMode === 'lyrics' &&
    hasAnyLyrics.value &&
    !lyricsLoading.value &&
    currentTrack.value?.videoId === lyricsData.value?.trackId
);
const translateLabel = computed(() => {
  if (isTranslating.value) return t('player.translating');
  return t(translatedLanguage.value ? 'player.showOriginal' : 'player.translateToHu');
});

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
  () => layoutStore.rightSidebarMode,
  (newMode) => {
    if (newMode === 'lyrics') {
      initialScrollDone = false;
      autoScrollEnabled = true;
      if (scrollResumeTimer) clearTimeout(scrollResumeTimer);
      nextTick(() => scrollToActiveLine(true));
    }
  }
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

function onResizeStart(event: MouseEvent | TouchEvent) {
  if ('button' in event && event.button !== 0) return;
  if (event.cancelable) {
    event.preventDefault();
  }
  isResizing.value = true;
  document.body.style.userSelect = 'none';
  document.body.style.cursor = 'ew-resize';
  document.body.classList.add('is-resizing-sidebar');

  const startX = 'touches' in event ? (event.touches[0]?.clientX ?? 0) : event.clientX;
  const startWidth = layoutStore.rightSidebarWidth;

  function onMove(e: MouseEvent | TouchEvent) {
    const currentX = 'touches' in e ? (e.touches[0]?.clientX ?? 0) : e.clientX;
    const delta = startX - currentX;
    layoutStore.setRightSidebarWidth(startWidth + delta);
  }

  function onEnd() {
    isResizing.value = false;
    activeResizeCleanup = null;
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
    document.body.classList.remove('is-resizing-sidebar');
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onEnd);
    document.removeEventListener('touchmove', onMove);
    document.removeEventListener('touchend', onEnd);
  }

  activeResizeCleanup = onEnd;
  document.addEventListener('mousemove', onMove);
  document.addEventListener('mouseup', onEnd);
  document.addEventListener('touchmove', onMove);
  document.addEventListener('touchend', onEnd);
}

const isShareOpen = ref(false);
const lyricTexts = computed(
  () =>
    lyricsData.value?.synced?.map(({ text }) => text) ??
    lyricsData.value?.plain?.split('\n').filter((line) => line.trim()) ??
    []
);
const canShareLyrics = computed(
  () =>
    layoutStore.rightSidebarMode === 'lyrics' &&
    lyricTexts.value.length > 0 &&
    lyricsData.value?.trackId === currentTrack.value?.videoId
);

const sidebarStyle = computed(() => ({
  width: `${layoutStore.rightSidebarWidth}px`
}));
</script>

<template>
  <aside
    class="right-sidebar"
    :class="{
      'right-sidebar--open': layoutStore.isRightSidebarOpen,
      'right-sidebar--resizing': isResizing
    }"
    :style="sidebarStyle"
    :aria-label="$t('player.openInfoPanel')">
    <div
      class="right-sidebar__resize-handle"
      :class="{ 'right-sidebar__resize-handle--active': isResizing }"
      role="separator"
      :aria-label="'Resize sidebar'"
      @mousedown="onResizeStart"
      @touchstart.passive="onResizeStart" />

    <div class="right-sidebar__header">
      <div class="right-sidebar__tabs">
        <AppTooltip :text="$t('player.nowPlaying')" position="bottom">
          <button
            id="sidebar-tab-info"
            class="right-sidebar__tab"
            :class="{
              'right-sidebar__tab--active': layoutStore.rightSidebarMode === 'info'
            }"
            :aria-label="$t('player.nowPlaying')"
            @click="layoutStore.setRightSidebarMode('info')">
            <AppIcon name="ph:music-note" />
          </button>
        </AppTooltip>
        <AppTooltip :text="$t('player.lyrics')" position="bottom">
          <button
            id="sidebar-tab-lyrics"
            class="right-sidebar__tab"
            :class="{
              'right-sidebar__tab--active': layoutStore.rightSidebarMode === 'lyrics'
            }"
            :aria-label="$t('player.lyrics')"
            @click="layoutStore.setRightSidebarMode('lyrics')">
            <AppIcon name="ph:microphone-stage" />
          </button>
        </AppTooltip>
        <AppTooltip :text="$t('player.queue')" position="bottom">
          <button
            id="sidebar-tab-queue"
            class="right-sidebar__tab"
            :class="{
              'right-sidebar__tab--active': layoutStore.rightSidebarMode === 'queue'
            }"
            :aria-label="$t('player.queue')"
            @click="layoutStore.setRightSidebarMode('queue')">
            <AppIcon name="ph:list-dashes" />
          </button>
        </AppTooltip>
        <AppTooltip :text="$t('rooms.title')" position="bottom">
          <button
            id="sidebar-tab-room"
            class="right-sidebar__tab"
            :class="{
              'right-sidebar__tab--active': layoutStore.rightSidebarMode === 'room'
            }"
            :aria-label="$t('rooms.title')"
            @click="layoutStore.setRightSidebarMode('room')">
            <AppIcon name="ph:users-three" />
          </button>
        </AppTooltip>
        <AppTooltip :text="$t('friends.title')" position="bottom">
          <button
            id="sidebar-tab-friends"
            class="right-sidebar__tab"
            :class="{
              'right-sidebar__tab--active': layoutStore.rightSidebarMode === 'friends'
            }"
            :aria-label="$t('friends.title')"
            @click="layoutStore.setRightSidebarMode('friends')">
            <AppIcon name="ph:user-sound" />
          </button>
        </AppTooltip>
      </div>
      <AppTooltip v-if="canTranslate" :text="translateLabel" position="bottom">
        <button
          type="button"
          class="right-sidebar__tab"
          :class="{ 'right-sidebar__tab--active': translatedLanguage }"
          :aria-label="translateLabel"
          :aria-busy="isTranslating"
          :disabled="isTranslating"
          @click="translatedLanguage ? resetTranslation() : translateLyrics('hu')">
          <AppSpinner v-if="isTranslating" size="sm" />
          <AppIcon v-else name="ph:translate" />
        </button>
      </AppTooltip>
      <AppTooltip :text="$t('player.closeInfoPanel')" position="bottom">
        <button
          id="sidebar-close-btn"
          class="right-sidebar__close"
          :aria-label="$t('player.closeInfoPanel')"
          @click="layoutStore.closeRightSidebar()">
          <AppIcon name="ph:x-bold" />
        </button>
      </AppTooltip>
    </div>

    <LyricsShareModal
      v-if="currentTrack"
      v-model="isShareOpen"
      :track="currentTrack"
      :lines="lyricTexts"
      :active-index="activeLineIndex" />

    <div class="right-sidebar__body">
      <RoomPanel v-if="layoutStore.rightSidebarMode === 'room'" has-title />
      <FriendsPanel v-else-if="layoutStore.rightSidebarMode === 'friends'" has-title />
      <div v-else-if="layoutStore.rightSidebarMode === 'info'" class="right-sidebar__info">
        <template v-if="!isHydrated">
          <div class="right-sidebar__artwork-wrap">
            <AppSkeleton width="100%" height="100%" border-radius="var(--radius-lg)" />
          </div>
          <div class="right-sidebar__track-meta" style="gap: 12px; margin-top: 24px">
            <AppSkeleton width="80%" height="24px" border-radius="var(--radius-sm)" />
            <AppSkeleton width="50%" height="18px" border-radius="var(--radius-sm)" />
          </div>
        </template>

        <template v-else-if="currentTrack">
          <div
            ref="vizWrapRef"
            class="right-sidebar__artwork-wrap"
            data-theme="black"
            :style="themeStore.darkSurfaceVariables">
            <video
              v-if="isMusicVideoMode && musicVideoUrl"
              ref="musicVideoRef"
              :key="musicVideoUrl"
              :src="musicVideoUrl"
              class="right-sidebar__music-video"
              :class="{ 'right-sidebar__music-video--ready': isVideoReady }"
              loop
              muted
              playsinline
              preload="auto"
              @loadedmetadata="onVideoLoadedMetadata"
              @canplay="onVideoCanPlay"
              @playing="onVideoPlaying"
              @error="onVideoError" />
            <img
              v-if="currentTrack.thumbnailUrl"
              :src="resizeImageUrl(currentTrack.thumbnailUrl, IMAGE_SIZE.thumb)"
              :alt="currentTrack.title"
              class="right-sidebar__artwork-bg" />
            <div v-else class="right-sidebar__artwork-placeholder">
              <AppIcon name="ph:music-notes-simple" />
            </div>

            <div
              v-if="isMusicVideoMode && (isMusicVideoLoading || (musicVideoUrl && !isVideoReady))"
              class="right-sidebar__music-video-loading">
              <AppSpinner size="md" />
            </div>

            <canvas v-show="!isMusicVideoMode" ref="canvasRef" class="right-sidebar__canvas" />

            <div class="right-sidebar__visualizer-selector">
              <BackgroundModeSelector
                :model-value="layoutStore.sidebarBackgroundMode"
                @update:model-value="layoutStore.setSidebarBackgroundMode" />
            </div>

            <div
              v-if="!isMusicVideoMode || !isVideoReady"
              class="right-sidebar__artwork-center"
              :class="{ 'right-sidebar__artwork-center--spinning': isPlaying }">
              <img
                v-if="currentTrack.thumbnailUrl"
                :src="resizeImageUrl(currentTrack.thumbnailUrl, IMAGE_SIZE.card)"
                :alt="currentTrack.title"
                class="right-sidebar__artwork-thumb" />
              <div v-else class="right-sidebar__artwork-placeholder-sm">
                <AppIcon name="ph:music-notes-simple" />
              </div>
            </div>

            <div class="right-sidebar__artwork-overlay" />
            <div class="right-sidebar__track-meta">
              <p class="right-sidebar__track-title">{{ currentTrack.title }}</p>
              <AppTrackArtists :track="currentTrack" class="right-sidebar__track-artist" />
            </div>
          </div>
        </template>

        <template v-else>
          <div class="right-sidebar__empty-state">
            <AppIcon name="ph:music-notes-duotone" class="right-sidebar__empty-icon" />
            <p class="right-sidebar__empty-text">{{ $t('player.noTrack') }}</p>
            <p class="right-sidebar__empty-hint">{{ $t('player.startSomething') }}</p>
          </div>
        </template>
      </div>

      <div v-else-if="layoutStore.rightSidebarMode === 'lyrics'" class="right-sidebar__lyrics">
        <button
          v-if="canShareLyrics"
          type="button"
          class="right-sidebar__share"
          :aria-label="$t('player.lyricsShare.title')"
          :data-tooltip="$t('player.lyricsShare.title')"
          data-tooltip-position="left"
          @click="isShareOpen = true">
          <AppIcon name="ph:share-network" />
        </button>
        <div
          v-if="
            !isHydrated ||
            lyricsLoading ||
            (currentTrack && lyricsData?.trackId !== currentTrack.videoId)
          "
          class="right-sidebar__lyrics-loading-skeleton">
          <AppSkeleton
            v-for="(width, index) in [
              '60%',
              '85%',
              '45%',
              '70%',
              '90%',
              '55%',
              '75%',
              '40%',
              '80%',
              '65%',
              '50%',
              '85%',
              '70%',
              '45%',
              '60%',
              '75%',
              '55%',
              '80%',
              '40%',
              '90%',
              '65%',
              '75%',
              '45%',
              '85%',
              '50%',
              '70%',
              '80%',
              '60%',
              '90%',
              '55%'
            ]"
            :key="index"
            :width="width"
            height="24px"
            border-radius="var(--radius-sm)"
            :style="{ opacity: Math.max(0.05, 1 - index * 0.035) }" />
        </div>

        <div v-else-if="!currentTrack" class="right-sidebar__empty-state">
          <AppIcon name="ph:music-notes-duotone" class="right-sidebar__empty-icon" />
          <p class="right-sidebar__empty-text">{{ $t('player.noTrack') }}</p>
          <p class="right-sidebar__empty-hint">{{ $t('player.startSomething') }}</p>
        </div>

        <div v-else-if="!hasAnyLyrics" class="right-sidebar__empty-state">
          <AppIcon name="ph:file-x-duotone" class="right-sidebar__empty-icon" />
          <p class="right-sidebar__empty-text">{{ $t('player.lyricsNotFound') }}</p>
        </div>

        <template v-else-if="hasSyncedLyrics">
          <div
            ref="lyricsListRef"
            class="right-sidebar__lyrics-list"
            tabindex="0"
            role="region"
            :aria-label="$t('player.lyrics')"
            @scroll.passive="onLyricsScroll">
            <div
              v-for="(line, idx) in syncedLines"
              :key="idx"
              :data-line="idx"
              class="right-sidebar__lyric-line"
              :class="{ 'right-sidebar__lyric-line--active': idx === activeLineIndex }"
              @click="player.seek(line.time)">
              <span class="right-sidebar__lyric-text">{{ line.text }}</span>
              <span v-if="line.translatedText" class="right-sidebar__lyric-translated">
                {{ line.translatedText }}
              </span>
            </div>
          </div>
        </template>

        <template v-else>
          <div
            class="right-sidebar__plain-lyrics-wrap"
            tabindex="0"
            role="region"
            :aria-label="$t('player.lyrics')">
            <p class="right-sidebar__unsync-badge">
              <AppIcon name="ph:warning" />
              {{ $t('player.lyricsNotSynced') }}
            </p>
            <p class="right-sidebar__plain-lyrics">
              {{ plainLyrics }}
            </p>
            <p v-if="lyricsData?.translatedPlain" class="right-sidebar__plain-translated">
              {{ lyricsData.translatedPlain }}
            </p>
          </div>
        </template>
      </div>

      <div v-else-if="layoutStore.rightSidebarMode === 'queue'" class="right-sidebar__queue">
        <div v-if="currentTrack" class="right-sidebar__now">
          <img
            v-if="currentTrack.thumbnailUrl"
            :src="resizeImageUrl(currentTrack.thumbnailUrl, IMAGE_SIZE.thumb)"
            :alt="currentTrack.title"
            class="right-sidebar__now-cover" />
          <p class="right-sidebar__now-title">{{ currentTrack.title }}</p>
          <AppTrackArtists :track="currentTrack" class="right-sidebar__now-artist" />
        </div>
        <PlayerQueue class="right-sidebar__queue-list" />
      </div>
    </div>
  </aside>
</template>

<style lang="scss" scoped>
.right-sidebar {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--color-bg);
  border-left: 1px solid var(--color-border);
  overflow: hidden;
  flex-shrink: 0;
  min-width: 240px;
  max-width: 30vw;

  &--resizing {
    transition: none;
    user-select: none;

    iframe,
    video,
    canvas {
      pointer-events: none !important;
    }
  }

  &__resize-handle {
    position: absolute;
    top: 0;
    left: 0;
    bottom: 0;
    width: 4px;
    cursor: ew-resize;
    z-index: 50;
    touch-action: none;
    background: transparent;
  }

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: var(--topbar-height);
    box-sizing: border-box;
    padding: 0 var(--space-2);
    flex-shrink: 0;
    gap: var(--space-2);
  }

  &__tabs {
    display: flex;
    flex: 1;
    min-width: 0;
  }

  &__tab {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    padding: var(--space-2);
    border: none;
    background: transparent;
    color: var(--color-text-secondary);
    font-size: 1.25rem;
    font-weight: var(--font-weight-medium);
    cursor: pointer;
    border-radius: var(--radius-md);
    transition: all var(--transition-fast);
    white-space: nowrap;
    overflow: hidden;

    span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &:hover {
      color: var(--color-text-primary);
      background: var(--color-surface-hover);
    }

    &--active {
      color: var(--color-text-primary);
      background: var(--color-surface-hover);
    }
  }

  &__close {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: none;
    background: transparent;
    color: var(--color-text-secondary);
    cursor: pointer;
    border-radius: var(--radius-md);
    font-size: var(--text-base);
    transition: all var(--transition-fast);

    &:hover {
      color: var(--color-text-primary);
      background: var(--color-surface-hover);
    }
  }

  &__body {
    flex: 1;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  &__info {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-3);
    overflow-y: auto;
    flex: 1;
  }

  &__artwork-wrap {
    position: relative;
    width: 100%;
    flex: 1;
    overflow: hidden;
    background: var(--color-surface-hover);
    box-shadow: var(--shadow-xl);
    flex-shrink: 0;
  }

  &__music-video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    z-index: 1;
    pointer-events: none;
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

  &__artwork-bg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: blur(18px) brightness(0.35) saturate(1.6);
    transform: scale(1.1);
    display: block;
  }

  &__canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  &__visualizer-selector {
    position: absolute;
    top: var(--space-4);
    right: var(--space-4);
    z-index: 10;

    --selector-size: 32px;
  }

  &__artwork-center {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) scale(var(--bass-scale, 1));
    width: 60%;
    aspect-ratio: 1 / 1;
    height: auto;
    border-radius: 50%;
    overflow: hidden;
    box-shadow:
      0 0 0 3px color-mix(in srgb, var(--color-primary) 40%, transparent),
      0 0 24px 6px color-mix(in srgb, var(--color-primary) 20%, transparent),
      var(--shadow-xl);
  }

  &__artwork-thumb {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    animation: artwork-spin 24s linear infinite;
    animation-play-state: paused;

    .right-sidebar__artwork-center--spinning & {
      animation-play-state: running;
    }
  }

  &__artwork-placeholder-sm {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 2.5rem;
    color: var(--color-text-secondary);
    background: var(--color-surface-hover);
    opacity: 0.5;
  }

  &__artwork-placeholder {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 4rem;
    color: var(--color-text-secondary);
    opacity: 0.4;
  }

  &__artwork-overlay {
    position: absolute;
    inset: 0;
    background: linear-gradient(
      to top,
      rgb(0 0 0 / 0.85) 0%,
      rgb(0 0 0 / 0.4) 40%,
      transparent 80%
    );
    pointer-events: none;
  }

  &__track-meta {
    position: absolute;
    bottom: 0;
    left: 0;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-6) var(--space-4) var(--space-4);
    z-index: 10;
  }

  &__track-title {
    font-size: var(--text-lg);
    font-weight: var(--font-weight-bold);
    color: #ffffff;
    margin: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    text-shadow: 0 2px 4px rgb(0 0 0 / 0.5);
  }

  &__track-artist {
    font-size: var(--text-sm);
    color: rgb(255 255 255 / 0.7);
    margin: 0;
    text-decoration: none;
    text-shadow: 0 1px 3px rgb(0 0 0 / 0.5);

    &--link {
      &:hover {
        color: #ffffff;
        text-decoration: underline;
      }
    }
  }

  &__empty-state {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    padding: var(--space-8) var(--space-4);
    text-align: center;
    width: 100%;
  }

  &__empty-icon {
    font-size: 3rem;
    color: var(--color-text-secondary);
    opacity: 0.4;
  }

  &__empty-text {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    color: var(--color-text-primary);
    margin: 0;
  }

  &__empty-hint {
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
    opacity: 0.7;
    margin: 0;
  }

  &__share {
    position: absolute;
    right: var(--space-4);
    bottom: var(--space-4);
    z-index: 2;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 1px solid var(--color-border);
    border-radius: 50%;
    background: var(--color-surface);
    color: var(--color-text-primary);
    font-size: 1.25rem;
    box-shadow: var(--shadow-lg);
    cursor: pointer;

    &:hover {
      border-color: var(--color-border-hover);
    }
  }

  &__lyrics {
    position: relative;
    flex: 1;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  &__queue {
    flex: 1;
    overflow-y: auto;
  }

  &__queue-list {
    height: auto;
    overflow: visible;
  }

  &__now {
    padding: var(--space-1) var(--space-4) 0;
  }

  &__now-cover {
    display: block;
    width: 100%;
    aspect-ratio: 1;
    border-radius: var(--radius-md);
    object-fit: cover;
  }

  &__now-title {
    margin-top: var(--space-3);
    overflow: hidden;
    font-size: 1.0625rem;
    font-weight: var(--font-weight-semibold);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__now-artist {
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }

  &__lyrics-list {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    padding: var(--space-8) var(--space-4) 50vh;
    scroll-behavior: smooth;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: -2px;
    }

    &::-webkit-scrollbar {
      width: 4px;
    }

    &::-webkit-scrollbar-thumb {
      background: var(--color-border);
      border-radius: var(--radius-full);
    }

    &::-webkit-scrollbar-button {
      display: none;
      width: 0;
      height: 0;
    }
  }

  &__lyric-line {
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--color-text-secondary);
    opacity: 0.9;
    transition: all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
    transform-origin: left center;
    cursor: pointer;
    line-height: 1.4;
    display: flex;
    flex-direction: column;
    gap: 4px;

    &:hover {
      color: var(--color-text-primary);
      opacity: 1;
    }

    &--active {
      color: var(--color-text-primary);
      opacity: 1;
      transform: scale(1.05);
      text-shadow: 0 0 20px color-mix(in srgb, var(--color-primary) 30%, transparent);
    }

    body.audio-reactive-lyrics &--active {
      transform: scale(calc(1 + var(--audio-bass, 0) * 0.15));
      text-shadow: 0 0 calc(10px + var(--audio-bass, 0) * 30px)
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

  &__lyric-text {
    display: block;
  }

  &__lyric-translated {
    display: block;
    font-size: 1.1rem;
    font-weight: 500;
    color: var(--color-primary);
  }

  &__plain-lyrics-wrap {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    padding: var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: -2px;
    }

    &::-webkit-scrollbar {
      width: 4px;
    }

    &::-webkit-scrollbar-thumb {
      background: var(--color-border);
      border-radius: var(--radius-full);
    }

    &::-webkit-scrollbar-button {
      display: none;
      width: 0;
      height: 0;
    }
  }

  &__unsync-badge {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
    background: var(--color-surface-hover);
    border-radius: var(--radius-full);
    padding: var(--space-1) var(--space-3);
    margin: 0;
    align-self: flex-start;
  }

  &__plain-lyrics {
    font-size: 1.1rem;
    line-height: 1.8;
    color: var(--color-text-primary);
    white-space: pre-wrap;
  }

  &__plain-translated {
    font-size: 1.1rem;
    line-height: 1.8;
    color: var(--color-primary);
    white-space: pre-wrap;
    margin-top: var(--space-6);
    padding-top: var(--space-6);
    border-top: 1px dashed var(--color-border);
  }

  &__lyrics-loading-skeleton {
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: var(--space-6) var(--space-4);
    gap: var(--space-4);
  }

  @media (max-width: 768px) {
    display: none;
  }
}

@keyframes artwork-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

:global(body.is-resizing-sidebar) {
  user-select: none !important;
  cursor: ew-resize !important;

  iframe,
  video,
  canvas {
    pointer-events: none !important;
  }
}
</style>
