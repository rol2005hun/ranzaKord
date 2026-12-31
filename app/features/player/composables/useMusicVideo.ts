import { getLocalStreamUrl, pauseLocalStream } from '@/features/player/utils/localStream';
import { signStreamUrl } from '@/features/player/utils/streamUrl';

import type {
  MusicVideoSearchResponse,
  MusicVideoTrackInput
} from '@/features/player/types/player.types';

const musicVideoUrl = ref<string | null>(null);
const isLoading = ref<boolean>(false);
const isNotFound = ref<boolean>(false);
const lastTrackKey = ref<string>('');
const videoCache = new Map<string, string>();
const notFoundCache = new Set<string>();
const pendingPreloads = new Map<string, Promise<string | null>>();
const MAX_VIDEO_CACHE_ENTRIES = 100;
let activeRequestId = 0;

function storeCachedVideo(key: string, url: string): void {
  if (videoCache.has(key)) {
    videoCache.delete(key);
  } else if (videoCache.size >= MAX_VIDEO_CACHE_ENTRIES) {
    const oldestKey = videoCache.keys().next().value;
    if (oldestKey !== undefined) {
      videoCache.delete(oldestKey);
    }
  }
  videoCache.set(key, url);
}

function storeNotFound(key: string): void {
  if (notFoundCache.has(key)) {
    notFoundCache.delete(key);
  } else if (notFoundCache.size >= MAX_VIDEO_CACHE_ENTRIES) {
    const oldestKey = notFoundCache.values().next().value;
    if (oldestKey !== undefined) {
      notFoundCache.delete(oldestKey);
    }
  }
  notFoundCache.add(key);
}

function getTrackKey(track: MusicVideoTrackInput): string {
  if (track.videoId) {
    return track.videoId;
  }
  const artistName = track.artist || track.artists?.[0]?.name || '';
  return `${track.title.toLowerCase().trim()}__${artistName.toLowerCase().trim()}`;
}

async function requestVideoUrl(track: MusicVideoTrackInput): Promise<string | null> {
  const artistName = track.artist || track.artists?.[0]?.name || '';
  if (!track.title && !artistName) return null;

  const data = await $fetch<MusicVideoSearchResponse>(useApiUrl('/api/musicvideo'), {
    params: { artist: artistName, title: track.title }
  });

  if (data.results.length > 0) {
    const vidId = data.results[0]?.videoId;
    if (vidId) {
      const localUrl = await getLocalStreamUrl(vidId, 'video');
      if (localUrl) return localUrl;
      const streamUrl = await signStreamUrl(useApiUrl(`/api/stream?v=${vidId}&type=video`));
      fetch(streamUrl, {
        method: 'GET',
        headers: { Range: 'bytes=0-1024' }
      }).catch(() => {});
      return streamUrl;
    }
  }

  return null;
}

export function useMusicVideo() {
  async function preloadMusicVideo(track: MusicVideoTrackInput): Promise<void> {
    const artistName = track.artist || track.artists?.[0]?.name || '';
    if (!track.title && !artistName) return;

    const key = getTrackKey(track);
    if (videoCache.has(key) || notFoundCache.has(key) || pendingPreloads.has(key)) return;

    const promise = requestVideoUrl(track)
      .then((url) => {
        if (url) {
          storeCachedVideo(key, url);
        } else {
          storeNotFound(key);
        }
        return url;
      })
      .catch(() => null)
      .finally(() => {
        pendingPreloads.delete(key);
      });

    pendingPreloads.set(key, promise);
    await promise;
  }

  async function fetchMusicVideo(track: MusicVideoTrackInput): Promise<void> {
    const artistName = track.artist || track.artists?.[0]?.name || '';
    const key = getTrackKey(track);

    if (key === lastTrackKey.value && (musicVideoUrl.value || isNotFound.value)) {
      isLoading.value = false;
      return;
    }

    lastTrackKey.value = key;
    musicVideoUrl.value = null;
    isNotFound.value = false;

    const cachedUrl = videoCache.get(key);
    if (cachedUrl) {
      videoCache.delete(key);
      videoCache.set(key, cachedUrl);
      const signedUrl = await signStreamUrl(cachedUrl);
      if (lastTrackKey.value !== key) return;
      musicVideoUrl.value = signedUrl;
      isLoading.value = false;
      return;
    }

    if (notFoundCache.has(key)) {
      isNotFound.value = true;
      isLoading.value = false;
      return;
    }

    const requestId = ++activeRequestId;
    isLoading.value = true;

    try {
      if (!track.title && !artistName && !track.videoId) {
        storeNotFound(key);
        isNotFound.value = true;
        return;
      }

      let pending = pendingPreloads.get(key);
      if (!pending) {
        pending = requestVideoUrl(track)
          .then((url) => {
            if (url) {
              storeCachedVideo(key, url);
            } else {
              storeNotFound(key);
            }
            return url;
          })
          .catch(() => null)
          .finally(() => {
            pendingPreloads.delete(key);
          });
        pendingPreloads.set(key, pending);
      }

      const streamUrl = await pending;
      if (requestId !== activeRequestId || lastTrackKey.value !== key) return;

      if (streamUrl) {
        musicVideoUrl.value = streamUrl;
      } else {
        storeNotFound(key);
        isNotFound.value = true;
      }
    } catch {
      if (requestId === activeRequestId && lastTrackKey.value === key) {
        isNotFound.value = true;
      }
    } finally {
      if (requestId === activeRequestId) {
        isLoading.value = false;
      }
    }
  }

  function resetMusicVideo(): void {
    activeRequestId++;
    if (musicVideoUrl.value) pauseLocalStream(musicVideoUrl.value);
    if (lastTrackKey.value) {
      videoCache.delete(lastTrackKey.value);
      notFoundCache.delete(lastTrackKey.value);
    }
    musicVideoUrl.value = null;
    isNotFound.value = false;
    isLoading.value = false;
    lastTrackKey.value = '';
  }

  function clearVideoCache(): void {
    activeRequestId++;
    videoCache.clear();
    notFoundCache.clear();
    pendingPreloads.clear();
  }

  return {
    musicVideoUrl,
    isLoading,
    isNotFound,
    fetchMusicVideo,
    preloadMusicVideo,
    resetMusicVideo,
    clearVideoCache
  };
}
