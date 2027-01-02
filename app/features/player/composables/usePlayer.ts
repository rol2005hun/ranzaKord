import type { ComputedRef } from 'vue';
import { effectScope } from 'vue';

import { useMusicVideo } from '@/features/player/composables/useMusicVideo';
import { useSponsorBlock } from '@/features/player/composables/useSponsorBlock';
import {
  getLocalStreamUrl,
  isLocalStreamUrl,
  pauseLocalStream
} from '@/features/player/utils/localStream';
import { getPlayerRemote } from '@/features/player/utils/playerRemote';
import {
  getRadioFeedback,
  isTiredOf,
  recordRadioFeedback,
  resetRadioFeedback
} from '../utils/radioFeedback';
import { signStreamUrl } from '@/features/player/utils/streamUrl';

import type {
  LocalPlayerControls,
  PlaybackContext,
  Track,
  TrackStatPayload
} from '@/features/player/types/player.types';
import type { SearchResult } from '@/features/search/types/search.types';

interface CachedPlayerRefs {
  currentTrack: ComputedRef<Track | null>;
  isPlaying: ComputedRef<boolean>;
  isLoading: ComputedRef<boolean>;
  volume: ComputedRef<number>;
  currentTimeSeconds: ComputedRef<number>;
  durationSeconds: ComputedRef<number>;
  error: ComputedRef<string | null>;
  playbackOrder: ComputedRef<'sequential' | 'random' | 'reverse'>;
  repeatMode: ComputedRef<'off' | 'all' | 'one'>;
  hasNext: ComputedRef<boolean>;
  hasPrev: ComputedRef<boolean>;
  isRemote: ComputedRef<boolean>;
  isLocked: ComputedRef<boolean>;
  isPlayLocked: ComputedRef<boolean>;
  nextTrack: ComputedRef<Track | null>;
  playbackContext: ComputedRef<PlaybackContext | null>;
  isKaraoke: ComputedRef<boolean>;
}

const {
  registerPauseCallback,
  onTrackEnded: sleepTimerOnTrackEnded,
  sleepTimerMode
} = useSleepTimer();

const audio1Ref = ref<HTMLAudioElement | null>(null);
const audio2Ref = ref<HTMLAudioElement | null>(null);
const activeAudioIndex = ref(0);

const activeAudio = computed(() =>
  activeAudioIndex.value === 0 ? audio1Ref.value : audio2Ref.value
);

let crossfadeGain1 = 1.0;
let crossfadeGain2 = 0.0;
let isCrossfading = false;
let crossfadeTriggered = false;
let crossfadeRafId: number | null = null;
let crossfadeIntervalId: ReturnType<typeof setInterval> | null = null;
let audioAbortController: AbortController | null = null;
let currentPlayRequestId = 0;
let preloadedTrackId: string | null = null;
let isPreloading = false;
let isRestoring = false;
let isFetchingMore = false;
let rateCorrection = 1;
let lastErrorToastTime = 0;
let lastPrevClickTime = 0;
let networkRecoveryTrackId: string | null = null;
let networkRecoveryCount = 0;
let networkRecoveryLastAt = 0;
let lastProbeTrackId: string | null = null;
let lastProbeAt = 0;
const MAX_NETWORK_RECOVERIES = 3;
const NETWORK_RECOVERY_RESET_MS = 45_000;
const NETWORK_RECOVERY_DELAYS_MS = [0, 1500, 4000];
const PROBE_THROTTLE_MS = 10_000;
const PRELOAD_LEAD_SECONDS = 20;

const initializedPlayerStores = new WeakSet<object>();
const cachedStoreRefs = new WeakMap<object, CachedPlayerRefs>();
const audioElement1Computed = computed(() => audio1Ref.value);
const audioElement2Computed = computed(() => audio2Ref.value);

const pausedByApp = new WeakSet<HTMLAudioElement>();

function pauseElement(el: HTMLAudioElement): void {
  if (!el.paused) pausedByApp.add(el);
  el.pause();
}

function stopCrossfadeTimers() {
  if (crossfadeRafId !== null) {
    cancelAnimationFrame(crossfadeRafId);
    crossfadeRafId = null;
  }
  if (crossfadeIntervalId !== null) {
    clearInterval(crossfadeIntervalId);
    crossfadeIntervalId = null;
  }
}

export function usePlayer() {
  const store = usePlayerStore();
  const layoutStore = useLayoutStore();
  const nuxtApp = useNuxtApp();
  const t = nuxtApp.$i18n.t;
  const toast = useToast();
  const {
    fetchSegments,
    clearSegments,
    shouldSkip,
    segments: sponsorSegments,
    getCachedSegments,
    getIntroSkip
  } = useSponsorBlock();
  const { preloadMusicVideo } = useMusicVideo();

  function isSponsorBlockOn(): boolean {
    return store.sponsorBlockEnabled && !getPlayerRemote();
  }

  function isCrossfadeOn(): boolean {
    return store.crossfadeEnabled && !getPlayerRemote();
  }

  function getNextTrack(): Track | null {
    const remote = getPlayerRemote();
    return remote ? remote.getNextTrack() : store.nextTrack();
  }

  function hasNextTrack(): boolean {
    return getPlayerRemote() ? getNextTrack() !== null : store.hasNext;
  }

  function formatMediaErrorCode(code?: number): string {
    switch (code) {
      case 1:
        return 'MEDIA_ERR_ABORTED';
      case 2:
        return 'MEDIA_ERR_NETWORK';
      case 3:
        return 'MEDIA_ERR_DECODE';
      case 4:
        return 'MEDIA_ERR_SRC_NOT_SUPPORTED';
      default:
        return 'UNKNOWN';
    }
  }

  function getBufferedRanges(audioEl?: HTMLAudioElement | null): string[] {
    if (!audioEl?.buffered || typeof audioEl.buffered.length !== 'number') return [];
    const ranges: string[] = [];
    for (let i = 0; i < audioEl.buffered.length; i++) {
      try {
        ranges.push(
          `${audioEl.buffered.start(i).toFixed(2)}-${audioEl.buffered.end(i).toFixed(2)}`
        );
      } catch {
        void 0;
      }
    }
    return ranges;
  }

  async function probeStreamDiagnostics(src: string, trackId: string | null): Promise<void> {
    if (!import.meta.client || typeof fetch !== 'function') return;
    if (!src || src.startsWith('blob:') || src.startsWith('data:')) return;
    if (!src.includes('/api/stream')) return;

    const probeNow = Date.now();
    if (trackId && trackId === lastProbeTrackId && probeNow - lastProbeAt < PROBE_THROTTLE_MS) {
      return;
    }
    lastProbeTrackId = trackId;
    lastProbeAt = probeNow;

    try {
      const res = await fetch(src, {
        method: 'GET',
        headers: { Range: 'bytes=0-1' }
      });
      const headersInfo = {
        contentType: res.headers.get('content-type'),
        contentRange: res.headers.get('content-range'),
        contentLength: res.headers.get('content-length')
      };

      if (!res.ok) {
        let responseBody: unknown = null;
        try {
          const text = await res.text();
          try {
            responseBody = JSON.parse(text) as unknown;
          } catch {
            responseBody = text.slice(0, 500);
          }
        } catch {
          void 0;
        }
        console.error(
          `[Player] Stream diagnostic probe failed | status=${res.status} (${res.statusText}) | type=${headersInfo.contentType} | range=${headersInfo.contentRange}`,
          {
            trackId,
            src,
            status: res.status,
            statusText: res.statusText,
            headers: headersInfo,
            responseBody
          }
        );
        return;
      }

      if (res.body && typeof res.body.cancel === 'function') {
        res.body.cancel().catch(() => {});
      }
    } catch (probeErr) {
      console.error('[Player] Stream diagnostic probe network error', {
        trackId,
        src,
        error:
          probeErr instanceof Error ? { name: probeErr.name, message: probeErr.message } : probeErr
      });
    }
  }

  function logPlaybackError(
    source: string,
    err?: unknown,
    audioEl?: HTMLAudioElement | null
  ): void {
    const mediaError = audioEl?.error;
    const errorObj = err instanceof Error ? { name: err.name, message: err.message } : err;
    const resolvedSrc = audioEl?.currentSrc || audioEl?.src || null;
    const trackId = store.currentTrack?.videoId ?? null;
    const mediaErrorCode = mediaError
      ? `${mediaError.code} (${formatMediaErrorCode(mediaError.code)})`
      : null;
    const mediaErrorMessage = mediaError?.message || null;

    const summary = `[Player] ${source} | track=${trackId} | err=${mediaErrorCode ?? 'none'} | msg=${mediaErrorMessage ?? (err instanceof Error ? err.message : 'none')} | net=${audioEl?.networkState ?? 'null'} | ready=${audioEl?.readyState ?? 'null'} | t=${audioEl?.currentTime ?? 'null'}/${audioEl?.duration ?? 'null'}`;

    console.error(summary, {
      trackId,
      title: store.currentTrack?.title ?? null,
      activeAudioIndex: activeAudioIndex.value,
      isCrossfading,
      crossfadeEnabled: isCrossfadeOn(),
      isRestoring,
      playbackSpeed: store.playbackSpeed ?? 1,
      online: typeof navigator !== 'undefined' ? navigator.onLine : null,
      src: resolvedSrc,
      networkState: audioEl?.networkState ?? null,
      readyState: audioEl?.readyState ?? null,
      currentTime: audioEl?.currentTime ?? null,
      duration: audioEl?.duration ?? null,
      paused: audioEl?.paused ?? null,
      ended: audioEl?.ended ?? null,
      buffered: getBufferedRanges(audioEl),
      mediaErrorCode,
      mediaErrorMessage,
      error: errorObj ?? null
    });

    if (resolvedSrc) {
      probeStreamDiagnostics(resolvedSrc, trackId).catch(() => {});
    }
  }

  function setPlaybackError(message: string): void {
    const now = Date.now();
    if (!store.error || now - lastErrorToastTime > 2500) {
      store.error = message;
      lastErrorToastTime = now;
      toast.danger(message);
    }
  }

  function syncMediaSessionPosition(el?: HTMLAudioElement | null) {
    if (!import.meta.client || !('mediaSession' in navigator)) return;
    const target = el ?? activeAudio.value;
    if (!target || !isFinite(target.duration) || target.duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: target.duration,
        playbackRate: target.playbackRate || 1,
        position: Math.min(Math.max(0, target.currentTime), target.duration)
      });
    } catch {
      void 0;
    }
  }

  function applyPlaybackRate() {
    const isRemote = getPlayerRemote() !== null;
    const rate = isRemote ? rateCorrection : (store.playbackSpeed ?? 1.0);
    const preservesPitch = isRemote || (store.preservesPitch ?? true);
    if (audio1Ref.value) {
      audio1Ref.value.playbackRate = rate;
      (
        audio1Ref.value as HTMLAudioElement & {
          preservesPitch?: boolean;
          mozPreservesPitch?: boolean;
          webkitPreservesPitch?: boolean;
        }
      ).preservesPitch = preservesPitch;
    }
    if (audio2Ref.value) {
      audio2Ref.value.playbackRate = rate;
      (
        audio2Ref.value as HTMLAudioElement & {
          preservesPitch?: boolean;
          mozPreservesPitch?: boolean;
          webkitPreservesPitch?: boolean;
        }
      ).preservesPitch = preservesPitch;
    }
    syncMediaSessionPosition();
  }

  function getApiUrl(path: string) {
    return useApiUrl(path);
  }

  async function getStreamUrl(videoId: string, cacheBust = false): Promise<string> {
    const authStore = useAuthStore();
    const finalVideoId = videoId;

    if (!finalVideoId || finalVideoId === 'undefined') {
      throw new Error('Invalid video ID');
    }

    if (authStore.currentUser?.isDemo) {
      if (import.meta.client) {
        toast.info(t('core.demoModeAudioToast') || 'Demo mode: Playing sample audio');
      }

      return 'https://upload.wikimedia.org/wikipedia/commons/c/c8/Example.ogg';
    }

    if (import.meta.client) {
      const { $pinia } = useNuxtApp();
      const offlineStore = useOfflineStore($pinia);
      const objectUrl = await offlineStore.getObjectUrl(finalVideoId);
      if (objectUrl) return objectUrl;
    }
    if (!cacheBust) {
      const localUrl = await getLocalStreamUrl(finalVideoId);
      if (localUrl) return localUrl;
    }
    const suffix = cacheBust ? `&_cb=${Date.now()}` : '';
    return signStreamUrl(getApiUrl(`/api/stream?v=${finalVideoId}${suffix}`));
  }

  function getEffectiveTrackStart(): number {
    if (!isSponsorBlockOn()) return 0;
    const segs =
      sponsorSegments.value.length > 0
        ? sponsorSegments.value
        : store.currentTrack?.videoId
          ? (getCachedSegments(store.currentTrack.videoId) ?? [])
          : [];
    for (const [start, end] of segs) {
      if (start <= 1.5 && end > start) {
        return end + 0.05;
      }
    }
    return 0;
  }

  function getEffectiveTrackEnd(actualDuration: number): number {
    if (!isSponsorBlockOn() || sponsorSegments.value.length === 0 || actualDuration <= 0) {
      return actualDuration;
    }
    let earliestOutroStart = actualDuration;
    for (const [start, end] of sponsorSegments.value) {
      if (
        start >= actualDuration * 0.6 &&
        (end >= actualDuration - 20 || end >= actualDuration * 0.92)
      ) {
        if (start < earliestOutroStart) {
          earliestOutroStart = start;
        }
      }
    }
    return earliestOutroStart;
  }

  function getEffectiveTimeLeft(currentTime: number, actualDuration: number): number {
    if (!isSponsorBlockOn() || sponsorSegments.value.length === 0) {
      return Math.max(0, actualDuration - currentTime);
    }
    const effectiveEnd = getEffectiveTrackEnd(actualDuration);
    if (currentTime >= effectiveEnd) return 0;

    let skippedAhead = 0;
    for (const [start, end] of sponsorSegments.value) {
      if (end >= actualDuration - 3) continue;
      if (end <= currentTime) continue;
      if (start >= effectiveEnd) continue;

      const clampedStart = Math.max(start, currentTime);
      const clampedEnd = Math.min(end, effectiveEnd);
      if (clampedEnd > clampedStart) {
        skippedAhead += clampedEnd - clampedStart;
      }
    }

    return Math.max(0, effectiveEnd - currentTime - skippedAhead);
  }

  async function preloadNextTrack(track: Track): Promise<void> {
    if (isPreloading) return;
    isPreloading = true;
    try {
      if (
        layoutStore.sidebarBackgroundMode === 'musicvideo' ||
        layoutStore.minimalistBackgroundMode === 'musicvideo'
      ) {
        preloadMusicVideo(track).catch(() => {});
      }
      if (isSponsorBlockOn()) {
        await fetchSegments(track.videoId, false);
      }
      const url = await getStreamUrl(track.videoId);
      const inactiveAudio = activeAudioIndex.value === 0 ? audio2Ref.value : audio1Ref.value;
      if (inactiveAudio && !isCrossfading && isCrossfadeOn()) {
        if (inactiveAudio.src !== url) {
          inactiveAudio.src = url;
          inactiveAudio.preload = 'auto';
          inactiveAudio.load();
        }
        const intro = getIntroSkip(track.videoId);
        if (intro > 0) {
          const seekInactive = () => {
            try {
              if (Math.abs(inactiveAudio.currentTime - intro) > 0.5) {
                inactiveAudio.currentTime = intro;
              }
            } catch {
              void 0;
            }
          };
          if (inactiveAudio.readyState >= 1) {
            seekInactive();
          } else {
            inactiveAudio.addEventListener('loadedmetadata', seekInactive, { once: true });
          }
        }
      } else {
        fetch(url, {
          method: 'GET',
          headers: { Range: 'bytes=0-1024' }
        }).catch(() => {});
      }
    } catch (err) {
      console.warn('[Player] preloadNextTrack failed', {
        trackId: track.videoId,
        error: err instanceof Error ? { name: err.name, message: err.message } : err
      });
    } finally {
      isPreloading = false;
    }
  }

  const {
    setGains,
    setEqGains,
    setStereoWidener,
    setBassBoost,
    applyReverbPreset,
    refreshSources,
    resumeAudioContext
  } = useAudioVisualizer();

  function applyVolumes() {
    setGains(crossfadeGain1, crossfadeGain2, store.volume, audio1Ref.value, audio2Ref.value);
  }

  function updateMediaSession(track: Track) {
    if (!import.meta.client || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        artwork: track.thumbnailUrl
          ? [{ src: track.thumbnailUrl, sizes: '512x512', type: 'image/jpeg' }]
          : []
      });
      navigator.mediaSession.playbackState = store.isPlaying ? 'playing' : 'paused';
      if (isFinite(track.durationSeconds) && track.durationSeconds > 0) {
        navigator.mediaSession.setPositionState({
          duration: track.durationSeconds,
          playbackRate: 1,
          position: Math.min(store.currentTimeSeconds, track.durationSeconds)
        });
      }
      navigator.mediaSession.setActionHandler('play', controls.resume);
      navigator.mediaSession.setActionHandler('pause', controls.pause);
      navigator.mediaSession.setActionHandler('previoustrack', controls.playPrev);
      navigator.mediaSession.setActionHandler('nexttrack', controls.playNext);
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          controls.seek(details.seekTime);
        }
      });
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        controls.seek(Math.max(0, store.currentTimeSeconds - (details.seekOffset || 10)));
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        controls.seek(
          Math.min(store.durationSeconds, store.currentTimeSeconds + (details.seekOffset || 10))
        );
      });
      navigator.mediaSession.setActionHandler('stop', controls.pause);
    } catch {
      void 0;
    }
  }

  function restoreMediaSession(): void {
    if (!import.meta.client || !('mediaSession' in navigator)) return;
    if (store.currentTrack) updateMediaSession(store.currentTrack);
    else navigator.mediaSession.metadata = null;
  }

  function bindAudio(el1: HTMLAudioElement, el2: HTMLAudioElement) {
    if (audioAbortController) {
      audioAbortController.abort();
    }
    audioAbortController = new AbortController();
    const { signal } = audioAbortController;

    audio1Ref.value = el1;
    audio2Ref.value = el2;
    activeAudioIndex.value = 0;
    crossfadeGain1 = 1.0;
    crossfadeGain2 = 0.0;
    isCrossfading = false;
    crossfadeTriggered = false;
    preloadedTrackId = null;
    refreshSources(el1, el2);
    applyPlaybackRate();

    const els = [el1, el2];

    els.forEach((el, index) => {
      el.addEventListener(
        'timeupdate',
        () => {
          if (isRestoring || store.isLoading || el.seeking) return;
          if (index === activeAudioIndex.value) {
            if (el.currentTime < 1 && store.currentTimeSeconds >= 1 && !store.isPlaying) {
              return;
            }
            store.currentTimeSeconds = el.currentTime;
            if (isFinite(el.duration) && el.duration > 0 && store.durationSeconds <= 0) {
              store.durationSeconds = el.duration;
              if (store.currentTrack && !store.currentTrack.durationSeconds) {
                store.currentTrack.durationSeconds = el.duration;
              }
            }

            const actualDuration = store.currentTrack?.durationSeconds || el.duration || 0;
            const effectiveEnd = getEffectiveTrackEnd(actualDuration);

            if (isSponsorBlockOn() && sponsorSegments.value.length > 0 && !isCrossfading) {
              const skipTo = shouldSkip(el.currentTime);
              if (skipTo !== null) {
                if (
                  actualDuration > 0 &&
                  (skipTo >= effectiveEnd ||
                    skipTo >= actualDuration - 20 ||
                    el.currentTime >= effectiveEnd - 1)
                ) {
                  if (store.hasNext) {
                    playNext();
                    return;
                  }
                  el.currentTime = actualDuration;
                  store.currentTimeSeconds = actualDuration;
                  pause();
                  return;
                }
                el.currentTime = skipTo;
                store.currentTimeSeconds = skipTo;
              }
            }

            if (actualDuration > 0 && hasNextTrack() && !isCrossfading) {
              const safeCrossfade =
                isCrossfadeOn() && store.crossfadeDuration > 0
                  ? Math.min(store.crossfadeDuration, actualDuration / 2)
                  : 0;
              const timeLeft = getEffectiveTimeLeft(el.currentTime, actualDuration);
              const preloadLeadTime = safeCrossfade + PRELOAD_LEAD_SECONDS;

              if (timeLeft > preloadLeadTime + 2 && preloadedTrackId) {
                preloadedTrackId = null;
              }

              if (timeLeft <= preloadLeadTime && !isPreloading) {
                const next = getNextTrack();
                if (next && next.videoId !== preloadedTrackId) {
                  preloadedTrackId = next.videoId;
                  preloadNextTrack(next);
                }
              }

              if (
                sleepTimerMode.value !== 'end-of-track' &&
                store.repeatMode !== 'one' &&
                isCrossfadeOn() &&
                store.crossfadeDuration > 0 &&
                !crossfadeTriggered &&
                timeLeft <= safeCrossfade
              ) {
                crossfadeTriggered = true;
                startCrossfade();
              }
            }
          }
        },
        { signal }
      );

      el.addEventListener(
        'durationchange',
        () => {
          if (index === activeAudioIndex.value && isFinite(el.duration) && el.duration > 0) {
            store.durationSeconds = el.duration;
            if (store.currentTrack && !store.currentTrack.durationSeconds) {
              store.currentTrack.durationSeconds = el.duration;
            }
            syncMediaSessionPosition(el);
          }
        },
        { signal }
      );

      el.addEventListener(
        'play',
        () => {
          if (index === activeAudioIndex.value) {
            store.isPlaying = true;
            resumeAudioContext();
            if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
            syncMediaSessionPosition(el);
          }
        },
        { signal }
      );

      el.addEventListener(
        'playing',
        () => {
          isRestoring = false;
          if (index === activeAudioIndex.value) {
            store.isPlaying = true;
            resumeAudioContext();
            if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
            syncMediaSessionPosition(el);
          }
        },
        { signal }
      );

      el.addEventListener(
        'pause',
        () => {
          const isExpected = pausedByApp.delete(el);
          if (!isExpected && !el.ended) getPlayerRemote()?.onInterrupted();
          if (index === activeAudioIndex.value && !isCrossfading) {
            store.isPlaying = false;
            if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
            syncMediaSessionPosition(el);
          }
        },
        { signal }
      );

      el.addEventListener(
        'seeked',
        () => {
          if (index === activeAudioIndex.value) {
            syncMediaSessionPosition(el);
          }
        },
        { signal }
      );

      el.addEventListener(
        'ended',
        () => {
          if (index !== activeAudioIndex.value) return;
          store.isPlaying = false;
          if (store.currentTrack) {
            recordTrackStat(store.currentTrack, Math.floor(el.currentTime), false);
            store.currentTimeSeconds = 0;
          }
          const handledBySleepTimer = sleepTimerOnTrackEnded();
          if (handledBySleepTimer) {
            pause();
            return;
          }
          const remote = getPlayerRemote();
          if (remote) {
            remote.onTrackEnded();
            return;
          }
          if (store.repeatMode === 'one') {
            seek(0);
            resume();
          } else {
            if (!isCrossfading) {
              const next = store.nextTrack();
              if (next) {
                playTrack(next);
              } else if (store.autoplayEnabled && store.currentTrack) {
                const trackId = store.currentTrack.videoId;
                fetchRadioNext(trackId).then((firstTrack) => {
                  if (firstTrack) playTrack(firstTrack);
                });
              }
            }
          }
        },
        { signal }
      );

      el.addEventListener(
        'stalled',
        () => {
          if (index === activeAudioIndex.value && store.isPlaying) {
            console.warn('[Player] Audio element stalled', {
              trackId: store.currentTrack?.videoId ?? null,
              src: el.currentSrc || el.src || null,
              networkState: el.networkState,
              readyState: el.readyState,
              currentTime: el.currentTime,
              buffered: getBufferedRanges(el)
            });
          }
        },
        { signal }
      );

      el.addEventListener(
        'error',
        () => {
          if (index === activeAudioIndex.value) {
            const current = store.currentTrack;
            const mediaErrCode = el.error?.code;
            const isLocal = isLocalStreamUrl(el.src);
            pauseLocalStream(el.src);
            const isRecoverableNetwork =
              (mediaErrCode === 2 || isLocal) &&
              current?.videoId &&
              (typeof navigator === 'undefined' || navigator.onLine);

            if (isRecoverableNetwork) {
              const recoveryNow = Date.now();
              if (
                networkRecoveryTrackId !== current.videoId ||
                recoveryNow - networkRecoveryLastAt > NETWORK_RECOVERY_RESET_MS
              ) {
                networkRecoveryTrackId = current.videoId;
                networkRecoveryCount = 0;
              }
              if (networkRecoveryCount < MAX_NETWORK_RECOVERIES) {
                const delay = NETWORK_RECOVERY_DELAYS_MS[networkRecoveryCount] ?? 4000;
                networkRecoveryCount++;
                networkRecoveryLastAt = recoveryNow;
                const resumeAt = el.currentTime > 0 ? el.currentTime : store.currentTimeSeconds;
                store.isLoading = true;
                setTimeout(() => {
                  if (store.currentTrack?.videoId !== current.videoId) return;
                  playTrack(current, false, true, resumeAt, true);
                }, delay);
                return;
              }
            }

            logPlaybackError('Audio element error event', undefined, el);
            store.isLoading = false;
            store.isPlaying = false;
            setPlaybackError(t('player.errors.playback'));
          } else if (el.getAttribute('src')) {
            console.warn('[Player] Preloaded/inactive audio element error event', {
              audioIndex: index,
              src: el.currentSrc || el.src || null,
              networkState: el.networkState,
              readyState: el.readyState,
              mediaErrorCode: el.error
                ? `${el.error.code} (${formatMediaErrorCode(el.error.code)})`
                : null,
              mediaErrorMessage: el.error?.message || null
            });
          }
        },
        { signal }
      );
    });

    applyVolumes();

    if (store.currentTrack) {
      updateMediaSession(store.currentTrack);
    }

    if (store.currentTrack && !getPlayerRemote()) {
      const bindRequestId = currentPlayRequestId;
      const restoredVideoId = store.currentTrack.videoId;
      const savedTime = store.currentTimeSeconds;
      const wasPlaying = store.isPlaying;
      let restoreTimer: ReturnType<typeof setTimeout> | null = null;

      store.isLoading = wasPlaying;
      if (savedTime > 0) isRestoring = true;

      const el = el1;
      getStreamUrl(restoredVideoId)
        .then((url) => {
          if (!isStillRestoredTrack()) return;
          el.src = url;
          el.load();
        })
        .catch((err) => {
          if (isStillRestoredTrack()) {
            logPlaybackError('restore getStreamUrl failed', err, el);
            store.isLoading = false;
            store.isPlaying = false;
          }
        });

      const isStillRestoredTrack = () =>
        store.currentTrack?.videoId === restoredVideoId && currentPlayRequestId === bindRequestId;

      const applySavedTime = () => {
        if (!isStillRestoredTrack()) return;
        if (savedTime > 0) {
          try {
            if (Math.abs(el.currentTime - savedTime) > 0.5) {
              el.currentTime = savedTime;
            }
          } catch {
            void 0;
          }
          store.currentTimeSeconds = savedTime;
        }
      };

      el.addEventListener(
        'loadedmetadata',
        () => {
          if (!isStillRestoredTrack()) return;
          applySavedTime();
          if (wasPlaying) {
            el.play()
              .then(() => {
                if (!isStillRestoredTrack()) return;
                store.isPlaying = true;
                isRestoring = false;
              })
              .catch((err) => {
                if (!isStillRestoredTrack()) return;
                if (!(err instanceof DOMException && err.name === 'AbortError')) {
                  logPlaybackError('restore play failed', err, el);
                }
                store.isPlaying = false;
                isRestoring = false;
              })
              .finally(() => {
                if (isStillRestoredTrack()) {
                  store.isLoading = false;
                }
              });
          }
        },
        { once: true, signal }
      );

      el.addEventListener(
        'canplay',
        () => {
          if (!isStillRestoredTrack()) return;
          applySavedTime();
          if (!wasPlaying) {
            if (restoreTimer) clearTimeout(restoreTimer);
            restoreTimer = setTimeout(() => {
              if (!isStillRestoredTrack()) return;
              isRestoring = false;
              store.currentTimeSeconds = savedTime;
            }, 600);
          }
        },
        { once: true, signal }
      );

      el.addEventListener(
        'seeked',
        () => {
          if (!isStillRestoredTrack()) return;
          if (isRestoring && !wasPlaying) {
            isRestoring = false;
            if (savedTime > 0 && Math.abs(el.currentTime - savedTime) <= 2) {
              store.currentTimeSeconds = el.currentTime;
              if (isFinite(el.duration) && el.duration > 0 && store.durationSeconds <= 0) {
                store.durationSeconds = el.duration;
                if (store.currentTrack && !store.currentTrack.durationSeconds) {
                  store.currentTrack.durationSeconds = el.duration;
                }
              }
            }
          }
        },
        { once: true, signal }
      );
    }
  }

  function startCrossfade() {
    const nextTrack = store.nextTrack();
    if (!nextTrack) return;

    const outAudio = activeAudio.value;
    const outIndex = activeAudioIndex.value;

    activeAudioIndex.value = activeAudioIndex.value === 0 ? 1 : 0;
    const inAudio = activeAudio.value;

    if (!inAudio) return;

    isCrossfading = true;

    const introStartTime = isSponsorBlockOn() ? getIntroSkip(nextTrack.videoId) : 0;

    if (isSponsorBlockOn()) {
      fetchSegments(nextTrack.videoId, true)
        .then((segs) => {
          const intro = segs.find(([start]) => start <= 1.5);
          if (intro && inAudio && isCrossfading && inAudio.currentTime < intro[1]) {
            try {
              inAudio.currentTime = intro[1] + 0.05;
              store.currentTimeSeconds = intro[1] + 0.05;
            } catch {
              void 0;
            }
          }
        })
        .catch(() => {});
    }

    const hadBrokenPreload = Boolean(inAudio.error);
    if (hadBrokenPreload) pauseLocalStream(inAudio.src);
    getStreamUrl(nextTrack.videoId, hadBrokenPreload)
      .then((url) => {
        const isNewSrc = hadBrokenPreload || inAudio.src !== url;
        if (isNewSrc) {
          inAudio.src = url;
          inAudio.load();
        }

        const applyIntroStart = () => {
          if (isFinite(inAudio.duration) && inAudio.duration > 0) {
            store.durationSeconds = inAudio.duration;
            if (store.currentTrack && !store.currentTrack.durationSeconds) {
              store.currentTrack.durationSeconds = inAudio.duration;
            }
          }
          if (introStartTime > 0 && inAudio.currentTime < introStartTime) {
            try {
              inAudio.currentTime = introStartTime;
              store.currentTimeSeconds = introStartTime;
            } catch {
              void 0;
            }
          }
        };

        if (inAudio.readyState >= 1) {
          applyIntroStart();
        } else {
          inAudio.addEventListener('loadedmetadata', applyIntroStart, { once: true });
        }

        inAudio.play().catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return;
          }
          logPlaybackError('startCrossfade play failed', err, inAudio);
          setTimeout(async () => {
            if (store.currentTrack?.videoId !== nextTrack.videoId) return;
            if (inAudio.currentTime > 0 && !inAudio.error) return;
            pauseLocalStream(url);
            const freshUrl = await getStreamUrl(nextTrack.videoId, true);
            if (store.currentTrack?.videoId !== nextTrack.videoId) return;
            inAudio.src = freshUrl;
            inAudio.load();
            inAudio.play().catch(() => {});
          }, 1500);
        });
      })
      .catch((err) => {
        logPlaybackError('startCrossfade getStreamUrl failed', err, inAudio);
      });

    if (store.currentTrack) {
      recordTrackStat(store.currentTrack, Math.floor(store.currentTimeSeconds), false);
      if (store.currentTrack.isRadio) {
        recordRadioFeedback(store.currentTrack, store.currentTimeSeconds);
      }
    }
    store.setTrack(nextTrack);
    checkAndFetchMore(nextTrack);
    if (isFinite(inAudio.duration) && inAudio.duration > 0) {
      store.durationSeconds = inAudio.duration;
      if (store.currentTrack && !store.currentTrack.durationSeconds) {
        store.currentTrack.durationSeconds = inAudio.duration;
      }
    }
    store.currentTimeSeconds = introStartTime;
    store.isPlaying = true;
    updateMediaSession(nextTrack);

    const durationMs = store.crossfadeDuration * 1000;
    const startTime = performance.now();

    function step(now?: number) {
      if (!isCrossfading) return;
      const currentNow = now ?? performance.now();
      const elapsed = currentNow - startTime;
      const progress = Math.min(1, Math.max(0, elapsed / durationMs));

      let fadeOut: number;
      let fadeIn: number;

      if (store.crossfadeType === 'dj') {
        fadeOut = Math.cos(progress * 0.5 * Math.PI);
        fadeIn = Math.sin(progress * 0.5 * Math.PI);
      } else {
        fadeOut = 1 - progress;
        fadeIn = progress;
      }

      if (outIndex === 0) {
        crossfadeGain1 = fadeOut;
        crossfadeGain2 = fadeIn;
      } else {
        crossfadeGain2 = fadeOut;
        crossfadeGain1 = fadeIn;
      }

      applyVolumes();

      if (progress >= 1) {
        isCrossfading = false;
        crossfadeTriggered = false;
        if (outAudio) {
          pauseElement(outAudio);
          outAudio.currentTime = 0;
        }
        stopCrossfadeTimers();
      }
    }

    function loop(now: number) {
      if (isCrossfading) {
        step(now);
        crossfadeRafId = requestAnimationFrame(loop);
      }
    }

    stopCrossfadeTimers();
    crossfadeRafId = requestAnimationFrame(loop);
    crossfadeIntervalId = setInterval(() => {
      if (isCrossfading) {
        step(performance.now());
      } else {
        stopCrossfadeTimers();
      }
    }, 100);
  }

  function resolveListenSource(): TrackStatPayload['source'] {
    const ctxType = store.playbackContext?.type;
    if (ctxType === 'album' || ctxType === 'artist') {
      return ctxType;
    }
    if (store.queue.length > 1) return 'playlist';
    return 'direct';
  }

  function resolveListenMode(): TrackStatPayload['mode'] {
    const layoutStore = useLayoutStore();
    if (layoutStore.isMinimalistView) {
      return layoutStore.minimalistBackgroundMode === 'musicvideo' ? 'musicvideo' : 'minimalist';
    }
    if (store.isKaraoke) return 'karaoke';
    if (layoutStore.isRightSidebarOpen && layoutStore.rightSidebarMode === 'lyrics')
      return 'lyrics';
    return 'normal';
  }

  function resolveListenDevice(): TrackStatPayload['device'] {
    if (!import.meta.client) return 'web';
    if (/android|ios|iphone|ipad/i.test(navigator.userAgent)) return 'mobile';
    if ('__TAURI_INTERNALS__' in window) return 'desktop';
    return 'web';
  }

  function resolveActiveEffects(): string[] {
    const effects: string[] = [];
    if (store.isSlowedReverb) effects.push('slowedReverb');
    if (store.isNightcore) effects.push('nightcore');
    if (store.bassBoostEnabled) effects.push('bassBoost');
    if (store.isSpatialAudio) effects.push('spatialAudio');
    if (store.eqEnabled && store.eqPreset !== 'flat') effects.push('eq');
    return effects;
  }

  function recordTrackStat(track: Track, listeningSeconds: number, skipped: boolean) {
    const authStore = useAuthStore();
    if (!authStore.isAuthenticated || authStore.currentUser?.isDemo) return;

    const payload: TrackStatPayload = {
      trackId: track.videoId,
      title: track.title,
      artist: track.artist,
      thumbnailUrl: track.thumbnailUrl,
      durationSeconds: track.durationSeconds,
      listeningSeconds,
      skipped,
      source: resolveListenSource(),
      mode: resolveListenMode(),
      device: resolveListenDevice(),
      effects: resolveActiveEffects()
    };
    $fetch(useApiUrl('/api/player/track-stat'), {
      method: 'POST',
      body: payload
    }).catch(() => {});
  }

  async function checkAndFetchMore(track: Track) {
    if (isFetchingMore || getPlayerRemote()) return;
    const ctx = store.playbackContext;
    if (!ctx || ctx.type === 'none') {
      if (!store.autoplayEnabled) return;
    }

    const q = store.queue;
    const idx = q.findIndex(
      (t) => (track.queueId && t.queueId === track.queueId) || t.videoId === track.videoId
    );

    if (idx < 0) {
      if (store.autoplayEnabled && q.length === 0) {
        isFetchingMore = true;
        try {
          await fetchRadioNext(track.videoId);
        } finally {
          isFetchingMore = false;
        }
      }
      return;
    }

    let tracksRemaining = q.length - 1 - idx;
    if (store.playbackOrder === 'random') {
      const remainingUnplayed = q.length - store.playHistory.length;
      tracksRemaining = Math.max(0, remainingUnplayed);
    }

    if (tracksRemaining > 5) return;

    isFetchingMore = true;

    try {
      if (ctx?.type === 'playlist' && ctx.sourceId && ctx.totalItems) {
        if (ctx.currentOffset < ctx.totalItems) {
          const limit = 50;
          const { $pinia } = useNuxtApp();
          const pStore = usePlaylistsStore($pinia);
          const result = await pStore.fetchDetail(ctx.sourceId, {
            offset: ctx.currentOffset,
            limit
          });
          if (result && result.tracks.length > 0) {
            const mapped = result.tracks.map((t) => ({
              videoId: t.videoId,
              title: t.title,
              artist: t.artist,
              artistId: t.artistId,
              artists: t.artists?.length
                ? t.artists.map((a) => ({ name: a.name, id: a.channelId }))
                : t.artist
                    .split(/,\s*|\s+feat\.\s+|\s+ft\.\s+|\s+&\s+/i)
                    .map((s) => ({ name: s.trim() }))
                    .filter((a) => a.name),
              thumbnailUrl: t.thumbnailUrl,
              durationSeconds: Math.round(t.durationMs / 1000)
            }));
            mapped.forEach((t) => store.addToQueue(t));
            if (store.playbackContext) {
              store.playbackContext.currentOffset += limit;
            }
          }
        } else if (store.autoplayEnabled) {
          const seed = store.queue[store.queue.length - 1]?.videoId || track.videoId;
          await fetchRadioNext(seed);
        }
      } else if (store.autoplayEnabled) {
        const seed = store.queue[store.queue.length - 1]?.videoId || track.videoId;
        await fetchRadioNext(seed);
      }
    } catch (e) {
      console.error('Failed to fetch more tracks', e);
    } finally {
      isFetchingMore = false;
    }
  }

  async function fetchRadioNext(videoId: string): Promise<Track | null> {
    const authStore = useAuthStore();
    if (authStore.currentUser?.isDemo) return null;

    if (!videoId || videoId === 'undefined') {
      const fallback = store.queue.find((t) => t.videoId && t.videoId !== 'undefined');
      if (fallback) {
        videoId = fallback.videoId;
      } else {
        return null;
      }
    }

    const requestTracks = async (
      url: string,
      body?: Record<string, string[]>
    ): Promise<Track[]> => {
      try {
        const res = await $fetch<Array<Track | SearchResult>>(
          useApiUrl(url),
          body ? { method: 'POST', body } : undefined
        );
        if (!Array.isArray(res)) return [];
        const result: Track[] = [];
        for (const item of res) {
          const vidId =
            'videoId' in item && item.videoId
              ? item.videoId
              : 'id' in item && item.id
                ? item.id
                : '';
          if (!vidId || vidId === 'undefined') continue;
          result.push({
            videoId: vidId,
            title: item.title,
            artist: item.artist,
            artists: item.artists,
            artistId: item.artistId,
            thumbnailUrl:
              item.thumbnailUrl || (vidId ? `https://i.ytimg.com/vi/${vidId}/hqdefault.jpg` : ''),
            durationSeconds: item.durationSeconds || 0,
            isRadio: true
          });
        }
        return result;
      } catch {
        return [];
      }
    };

    const { finishedIds, skippedArtists } = getRadioFeedback();
    let candidates = await requestTracks('/api/player/radio', {
      seedIds: [...finishedIds.filter((id) => id !== videoId), videoId],
      excludeIds: [...store.playHistory, ...store.queue.slice(-100)].map((item) => item.videoId),
      skippedArtists
    });

    if (candidates.length === 0) {
      const related = await requestTracks(`/api/search/related?videoId=${videoId}`);
      candidates = related.filter(
        (rt) => !store.queue.slice(-20).some((qt) => qt.videoId === rt.videoId)
      );
    }

    if (candidates.length === 0 && store.queue.length > 0) {
      const lastTrack = store.queue[store.queue.length - 1];
      if (
        lastTrack &&
        lastTrack.videoId &&
        lastTrack.videoId !== 'undefined' &&
        lastTrack.videoId !== videoId
      ) {
        const related = await requestTracks(`/api/search/related?videoId=${lastTrack.videoId}`);
        candidates = related.filter(
          (rt) => !store.queue.slice(-20).some((qt) => qt.videoId === rt.videoId)
        );
      }
    }

    if (candidates.length === 0 && store.currentTrack?.artist) {
      const searchRes = await requestTracks(
        `/api/search?q=${encodeURIComponent(store.currentTrack.artist)}&type=song`
      );
      candidates = (searchRes || []).filter(
        (rt) => !store.queue.slice(-20).some((qt) => qt.videoId === rt.videoId)
      );
    }

    if (candidates.length === 0) {
      const featured = await requestTracks('/api/home/featured-tracks');
      candidates = (featured || []).filter(
        (rt) => !store.queue.slice(-10).some((qt) => qt.videoId === rt.videoId)
      );
      if (candidates.length === 0 && (featured || []).length > 0) {
        candidates = featured || [];
      }
    }

    if (candidates.length > 0) {
      const toAdd = candidates.slice(0, 10).map((t) => ({ ...t, isRadio: true }));
      toAdd.forEach((t) => store.addToQueue(t));
      return toAdd[0] ?? null;
    }

    return null;
  }

  async function playTrack(
    track: Track,
    fromHistory = false,
    force = false,
    startTime?: number,
    cacheBust = false
  ): Promise<void> {
    if (!track.videoId || track.videoId === 'undefined') {
      return;
    }

    if (!cacheBust && networkRecoveryTrackId !== track.videoId) {
      networkRecoveryTrackId = track.videoId;
      networkRecoveryCount = 0;
    }

    if (
      !force &&
      store.currentTrack?.videoId === track.videoId &&
      !store.error &&
      !store.isLoading
    ) {
      togglePlay();
      return;
    }

    const requestId = ++currentPlayRequestId;

    if (audio1Ref.value) {
      pauseElement(audio1Ref.value);
      audio1Ref.value.currentTime = 0;
    }
    if (audio2Ref.value) {
      pauseElement(audio2Ref.value);
      audio2Ref.value.currentTime = 0;
    }

    isCrossfading = false;
    crossfadeTriggered = false;
    preloadedTrackId = null;
    stopCrossfadeTimers();

    const isNewPlay = startTime === undefined || store.currentTrack?.videoId !== track.videoId;
    if (store.currentTrack && store.currentTimeSeconds > 0 && isNewPlay) {
      const skipped = store.currentTimeSeconds < store.durationSeconds * 0.9;
      recordTrackStat(store.currentTrack, Math.floor(store.currentTimeSeconds), skipped);
      if (store.currentTrack.isRadio) {
        recordRadioFeedback(store.currentTrack, store.currentTimeSeconds);
        if (isTiredOf(store.currentTrack.artist)) store.dropUpcomingRadio(track, isTiredOf);
      }
    }

    const introStartTime = startTime ?? (isSponsorBlockOn() ? getIntroSkip(track.videoId) : 0);
    const effectiveStartTime = introStartTime > 0 ? introStartTime : (startTime ?? 0);

    store.setTrack(track, fromHistory);
    store.currentTimeSeconds = effectiveStartTime;
    store.isLoading = true;
    store.isPlaying = false;
    store.error = null;

    clearSegments();
    if (isSponsorBlockOn()) {
      fetchSegments(track.videoId);
    }

    checkAndFetchMore(track);
    updateMediaSession(track);

    try {
      await nextTick();
      if (requestId !== currentPlayRequestId) return;

      const el = activeAudio.value;
      if (!el) {
        store.isLoading = false;
        return;
      }

      crossfadeGain1 = activeAudioIndex.value === 0 ? 1.0 : 0.0;
      crossfadeGain2 = activeAudioIndex.value === 1 ? 1.0 : 0.0;
      applyVolumes();

      const otherEl = activeAudioIndex.value === 0 ? audio2Ref.value : audio1Ref.value;
      if (otherEl && otherEl !== el) {
        pauseElement(otherEl);
        otherEl.currentTime = 0;
        if (typeof otherEl.removeAttribute === 'function') {
          otherEl.removeAttribute('src');
        }
        otherEl.load();
      }

      const streamUrl = await getStreamUrl(track.videoId, cacheBust);
      if (requestId !== currentPlayRequestId) return;

      el.src = streamUrl;
      el.load();

      if (effectiveStartTime > 0) {
        isRestoring = true;
        try {
          el.currentTime = effectiveStartTime;
        } catch {
          void 0;
        }
      }

      const { connect } = useAudioVisualizer();
      if (audio1Ref.value && audio2Ref.value) {
        connect(audio1Ref.value, audio2Ref.value, store.volume);
      }

      resumeAudioContext();
      applyPlaybackRate();
      await el.play();
      if (requestId !== currentPlayRequestId) {
        pauseElement(el);
        el.currentTime = 0;
        return;
      }

      if (effectiveStartTime > 0) {
        try {
          el.currentTime = effectiveStartTime;
        } catch {
          void 0;
        }
      }
      isRestoring = false;

      store.isPlaying = true;
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'playing';
      }
      prefetchNextTrack();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        console.info('[Player] playTrack aborted by newer request', {
          trackId: track.videoId,
          requestId,
          currentPlayRequestId
        });
        return;
      }
      const failedUrl = activeAudio.value?.src ?? '';
      const isBlocked = err instanceof DOMException && err.name === 'NotAllowedError';
      if (isLocalStreamUrl(failedUrl) && !isBlocked) return;
      if (requestId === currentPlayRequestId) {
        logPlaybackError('playTrack failed', err, activeAudio.value);
        if (!store.error) {
          setPlaybackError(t(isBlocked ? 'player.errors.tapToPlay' : 'player.errors.stream'));
        }
      }
    } finally {
      if (requestId === currentPlayRequestId) {
        store.isLoading = false;
      }
    }
  }

  async function prefetchNextTrack(): Promise<void> {
    if (!import.meta.client || useAuthStore().currentUser?.isDemo) return;
    const next = getNextTrack();
    if (!next?.videoId) return;
    const url = await getStreamUrl(next.videoId);
    if (url.startsWith('blob:') || isLocalStreamUrl(url)) return;
    fetch(url, {
      headers: { Range: 'bytes=0-0' }
    }).catch(() => {});
  }

  function pause() {
    if (audio1Ref.value) {
      pauseElement(audio1Ref.value);
    }
    if (audio2Ref.value) {
      pauseElement(audio2Ref.value);
    }
    if (activeAudio.value) {
      store.isPlaying = false;
      if (import.meta.client && store.currentTimeSeconds > 0) {
        try {
          localStorage.setItem('player_currentTimeSeconds', String(store.currentTimeSeconds));
        } catch {
          void 0;
        }
      }
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
      syncMediaSessionPosition();
    }
  }

  function resume() {
    resumeAudioContext();
    const otherEl = activeAudioIndex.value === 0 ? audio2Ref.value : audio1Ref.value;
    if (otherEl && otherEl !== activeAudio.value) {
      pauseElement(otherEl);
    }
    if (activeAudio.value && store.currentTrack) {
      if (
        store.currentTimeSeconds > 0 &&
        Math.abs(activeAudio.value.currentTime - store.currentTimeSeconds) > 1
      ) {
        try {
          activeAudio.value.currentTime = store.currentTimeSeconds;
        } catch {
          void 0;
        }
      }
      activeAudio.value
        .play()
        .then(() => {
          store.isPlaying = true;
          isRestoring = false;
          if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return;
          }
          logPlaybackError('resume failed', err, activeAudio.value);
          store.isPlaying = false;
          setPlaybackError(t('player.errors.playback'));
        });
    }
  }

  function togglePlay() {
    if (store.isPlaying) {
      pause();
    } else {
      if (store.error && store.currentTrack) {
        playTrack(store.currentTrack, true);
      } else {
        resume();
      }
    }
  }

  function seek(seconds: number) {
    if (activeAudio.value) {
      isRestoring = false;
      activeAudio.value.currentTime = seconds;
      store.currentTimeSeconds = seconds;
      if (import.meta.client && seconds > 0) {
        localStorage.setItem('player_currentTimeSeconds', String(seconds));
      }
      store.syncDiscordPresence(true);
      if (
        'mediaSession' in navigator &&
        isFinite(store.durationSeconds) &&
        store.durationSeconds > 0
      ) {
        try {
          navigator.mediaSession.setPositionState({
            duration: store.durationSeconds,
            playbackRate: 1,
            position: Math.min(seconds, store.durationSeconds)
          });
        } catch {
          void 0;
        }
      }
    }
  }

  function setVolume(value: number) {
    store.volume = value;
    applyVolumes();
  }

  async function playNext(): Promise<void> {
    const next = store.nextTrack();
    if (next) {
      playTrack(next);
    } else if (store.autoplayEnabled && store.currentTrack) {
      const requestId = currentPlayRequestId;
      store.isLoading = true;
      const radioTrack = await fetchRadioNext(store.currentTrack.videoId);
      if (requestId !== currentPlayRequestId) return;
      if (radioTrack) {
        playTrack(radioTrack);
      } else {
        store.isLoading = false;
      }
    }
  }

  function playPrev() {
    const now = Date.now();
    const isDoubleClicked = now - lastPrevClickTime < 2500;
    lastPrevClickTime = now;

    const effectiveStart = getEffectiveTrackStart();

    if (!isDoubleClicked && store.currentTimeSeconds > effectiveStart + 3) {
      seek(effectiveStart);
      return;
    }

    const prev = store.prevTrack();
    if (prev) {
      playTrack(prev, true);
    } else {
      seek(effectiveStart);
    }
  }

  function toggleShuffle() {
    if (store.playbackOrder === 'random') {
      store.playbackOrder = 'sequential';
    } else {
      store.playbackOrder = 'random';
    }
  }

  function toggleRepeat() {
    if (store.repeatMode === 'off') store.repeatMode = 'all';
    else if (store.repeatMode === 'all') store.repeatMode = 'one';
    else store.repeatMode = 'off';
  }

  function addToQueue(track: Track) {
    store.addToQueue(track);
  }

  function setQueue(tracks: Track[]) {
    store.setQueue(tracks);
  }

  function playQueue(tracks: Track[], startIndex = 0, force = true) {
    store.setQueue(tracks);
    const track = tracks[startIndex];
    if (track) {
      playTrack(track, false, force);
    }
  }

  function toTrack(source: Track | SearchResult): Track {
    return {
      videoId: 'videoId' in source ? source.videoId : source.id,
      title: source.title,
      artist: source.artist,
      thumbnailUrl: source.thumbnailUrl,
      durationSeconds: source.durationSeconds || 0
    };
  }

  function startRadio(seed: Track | SearchResult, radioTitle?: string) {
    store.autoplayEnabled = true;
    const mappedTrack: Track = { ...toTrack(seed), isRadio: true };
    store.playbackContext = {
      type: 'radio',
      sourceId: mappedTrack.videoId,
      name: radioTitle || `${seed.artist} Rádió`,
      currentOffset: 0
    };
    resetRadioFeedback();
    store.setQueue([mappedTrack]);
    if (store.currentTrack?.videoId !== mappedTrack.videoId) {
      playTrack(mappedTrack, false, true);
    } else {
      if (!store.isPlaying) resume();
      checkAndFetchMore(mappedTrack);
    }
  }

  function startDailyMix(mixTitle: string, tracks: Array<Track | SearchResult>) {
    store.autoplayEnabled = true;
    const mappedTracks = tracks.map(toTrack);
    store.playbackContext = {
      type: 'playlist',
      sourceId: mixTitle,
      name: mixTitle,
      currentOffset: 0
    };
    playQueue(mappedTracks, 0, true);
  }

  const controls = {
    playTrack(
      track: Track,
      fromHistory = false,
      force = false,
      startTime?: number,
      cacheBust = false
    ): Promise<void> {
      const remote = getPlayerRemote();
      if (!remote) return playTrack(track, fromHistory, force, startTime, cacheBust);
      if (!force && store.currentTrack?.videoId === track.videoId) {
        remote.toggle();
      } else {
        remote.load([track], 0);
      }
      return Promise.resolve();
    },
    playQueue(tracks: Track[], startIndex = 0, force = true): void {
      const remote = getPlayerRemote();
      if (remote) remote.load(tracks, startIndex);
      else playQueue(tracks, startIndex, force);
    },
    addToQueue(track: Track): void {
      const remote = getPlayerRemote();
      if (remote) remote.add(track);
      else addToQueue(track);
    },
    togglePlay(): void {
      const remote = getPlayerRemote();
      if (remote) remote.toggle();
      else togglePlay();
    },
    pause(): void {
      const remote = getPlayerRemote();
      if (remote) remote.pause();
      else pause();
    },
    resume(): void {
      const remote = getPlayerRemote();
      if (remote) remote.resume();
      else resume();
    },
    seek(seconds: number): void {
      const remote = getPlayerRemote();
      if (remote) remote.seek(seconds);
      else seek(seconds);
    },
    playNext(): Promise<void> {
      const remote = getPlayerRemote();
      if (!remote) return playNext();
      remote.next();
      return Promise.resolve();
    },
    playPrev(): void {
      const remote = getPlayerRemote();
      if (remote) remote.seek(0);
      else playPrev();
    },
    startRadio(seed: Track | SearchResult, radioTitle?: string): void {
      const remote = getPlayerRemote();
      if (remote) remote.load([toTrack(seed)], 0);
      else startRadio(seed, radioTitle);
    },
    startDailyMix(mixTitle: string, tracks: Array<Track | SearchResult>): void {
      const remote = getPlayerRemote();
      if (remote) remote.load(tracks.map(toTrack), 0);
      else startDailyMix(mixTitle, tracks);
    }
  };

  const local: LocalPlayerControls = {
    playTrack: (track, startTime, isShown) => playTrack(track, isShown, true, startTime),
    pause,
    resume,
    seek,
    setRateCorrection(rate) {
      if (rate === rateCorrection) return;
      rateCorrection = rate;
      applyPlaybackRate();
    }
  };

  function toggleKaraoke() {
    store.isKaraoke = !store.isKaraoke;
    const { setKaraoke } = useAudioVisualizer();
    setKaraoke(store.isKaraoke);
  }

  if (!initializedPlayerStores.has(store)) {
    initializedPlayerStores.add(store);
    registerPauseCallback(() => {
      getPlayerRemote()?.leave();
      pause();
    });
    const scope = effectScope(true);
    scope.run(() => {
      watch(
        () => [store.playbackSpeed, store.preservesPitch, getPlayerRemote()],
        () => {
          applyPlaybackRate();
        }
      );

      watch(
        () => store.eqEnabled,
        (enabled) => setEqGains(store.eqBands, enabled)
      );

      watch(
        () => store.eqBands,
        (bands) => setEqGains(bands, store.eqEnabled),
        { deep: true }
      );

      watch(
        () => store.isStereoWidener,
        (widener) => setStereoWidener(widener)
      );

      watch(
        () => store.bassBoostEnabled,
        (enabled) => setBassBoost(enabled)
      );

      watch(
        () => store.reverbPreset,
        (preset) => applyReverbPreset(preset)
      );

      watch(
        () => store.autoplayEnabled,
        (enabled) => {
          if (enabled && store.currentTrack) {
            checkAndFetchMore(store.currentTrack);
          }
        }
      );

      watch(isSponsorBlockOn, (enabled) => {
        if (enabled && store.currentTrack?.videoId) {
          fetchSegments(store.currentTrack.videoId);
        } else if (!enabled) {
          clearSegments();
        }
      });
    });
  }

  let refs = cachedStoreRefs.get(store);
  if (!refs) {
    const refsScope = effectScope(true);
    const createdRefs: CachedPlayerRefs = {
      currentTrack: computed(() => store.currentTrack),
      isPlaying: computed(() => store.isPlaying),
      isLoading: computed(() => store.isLoading),
      volume: computed(() => store.volume),
      currentTimeSeconds: computed(() => store.currentTimeSeconds),
      durationSeconds: computed(() => store.durationSeconds),
      error: computed(() => store.error),
      playbackOrder: computed(() => store.playbackOrder),
      repeatMode: computed(() => store.repeatMode),
      hasNext: computed(hasNextTrack),
      hasPrev: computed(() => (getPlayerRemote() ? store.currentTrack !== null : store.hasPrev)),
      isRemote: computed(() => getPlayerRemote() !== null),
      isLocked: computed(() => getPlayerRemote()?.canControl() === false),
      isPlayLocked: computed(() => {
        const remote = getPlayerRemote();
        return remote !== null && !remote.canControl() && !remote.needsUser();
      }),
      nextTrack: computed(() => (hasNextTrack() ? getNextTrack() : null)),
      playbackContext: computed(() => store.playbackContext),
      isKaraoke: computed(() => store.isKaraoke)
    };
    refs = refsScope.run(() => createdRefs) ?? createdRefs;
    cachedStoreRefs.set(store, refs);
  }

  return {
    currentTrack: refs.currentTrack,
    isPlaying: refs.isPlaying,
    isLoading: refs.isLoading,
    volume: refs.volume,
    currentTimeSeconds: refs.currentTimeSeconds,
    durationSeconds: refs.durationSeconds,
    error: refs.error,
    playbackOrder: refs.playbackOrder,
    repeatMode: refs.repeatMode,
    hasNext: refs.hasNext,
    hasPrev: refs.hasPrev,
    isRemote: refs.isRemote,
    isLocked: refs.isLocked,
    isPlayLocked: refs.isPlayLocked,
    nextTrack: refs.nextTrack,
    audioElement: activeAudio,
    audioElement1: audioElement1Computed,
    audioElement2: audioElement2Computed,
    bindAudio,
    ...controls,
    local,
    restoreMediaSession,
    setVolume,
    toggleShuffle,
    toggleRepeat,
    setQueue,
    playbackContext: refs.playbackContext,
    isKaraoke: refs.isKaraoke,
    toggleKaraoke
  };
}
