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
let activeRequestId = 0;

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
      const streamUrl = useApiUrl(`/api/stream?v=${vidId}&type=video`);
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
          videoCache.set(key, url);
        } else {
          notFoundCache.add(key);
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
      musicVideoUrl.value = cachedUrl;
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
        notFoundCache.add(key);
        isNotFound.value = true;
        return;
      }

      let pending = pendingPreloads.get(key);
      if (!pending) {
        pending = requestVideoUrl(track)
          .then((url) => {
            if (url) {
              videoCache.set(key, url);
            } else {
              notFoundCache.add(key);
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
        notFoundCache.add(key);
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
