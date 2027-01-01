import { isTrackByArtist } from '@/utils/artist';

import type { TrackListItem } from '@/components/shared/TrackList.vue';
import type { Track } from '@/features/player/types/player.types';
import type {
  AlbumDetail,
  ArtistDetail,
  PaginatedSongs,
  SearchResult
} from '@/features/search/types/search.types';

export function useArtist(id: string, isChannel = false) {
  const headers = useRequestHeaders(['cookie']);
  const { togglePlay, isPlaying, currentTrack, playQueue } = usePlayer();
  const playerStore = usePlayerStore();

  const {
    data: artist,
    status,
    error
  } = useFetch<ArtistDetail>('/api/artist', {
    headers,
    query: isChannel ? { id, channel: '1' } : { id },
    getCachedData(key) {
      const nuxtApp = useNuxtApp();
      return nuxtApp.payload.data[key] || nuxtApp.static.data[key];
    }
  });

  const allSongs = ref<SearchResult[]>([]);

  const continuation = ref<string | null>(null);
  const isLoadingSongs = ref(true);
  const hasLoadedInitialSongs = ref(false);
  const retryCount = ref(0);
  let retryTimeout: ReturnType<typeof setTimeout> | null = null;
  let isDisposed = false;

  onBeforeUnmount(() => {
    isDisposed = true;
    if (retryTimeout) {
      clearTimeout(retryTimeout);
      retryTimeout = null;
    }
  });

  const isArtistPlaying = computed(() => {
    if (allSongs.value.length === 0) return false;
    if (!isPlaying.value) return false;
    return allSongs.value.some((t: SearchResult) => t.id === currentTrack.value?.videoId);
  });

  const isArtistLoading = computed(() => {
    if (allSongs.value.length === 0) return false;
    if (!playerStore.isLoading) return false;
    return allSongs.value.some((t: SearchResult) => t.id === currentTrack.value?.videoId);
  });

  const mappedTopSongs = computed<TrackListItem[]>(() => {
    if (!artist.value?.topSongs) return [];
    return artist.value.topSongs.slice(0, 10).map((song) => {
      let duration = song.durationSeconds;
      if (!duration) {
        const found = allSongs.value.find((s) => s.id === song.id);
        if (found?.durationSeconds) {
          duration = found.durationSeconds;
        }
      }
      let playsStr = song.plays;
      if (playsStr) {
        playsStr = playsStr.split(' ')[0];
      }

      return {
        id: song.id,
        title: song.title,
        artist: song.artist,
        artistId: song.artistId,
        thumbnailUrl: song.thumbnailUrl,
        durationSeconds: duration || 0,
        plays: playsStr
      };
    });
  });

  const mappedAllSongs = computed<TrackListItem[]>(() =>
    allSongs.value.map((song) => {
      let playsStr = song.plays;
      if (playsStr) {
        playsStr = playsStr.split(' ')[0];
      }

      return {
        id: song.id,
        title: song.title,
        artist: song.artist,
        artistId: song.artistId,
        thumbnailUrl: song.thumbnailUrl,
        durationSeconds: song.durationSeconds || 0,
        plays: playsStr
      };
    })
  );

  function buildDedupKey(item: SearchResult): string {
    return item.durationSeconds && item.durationSeconds > 0
      ? `${item.title.trim().toLowerCase()}|${item.durationSeconds}`
      : `${item.title.trim().toLowerCase()}|${item.artist.trim().toLowerCase()}`;
  }

  async function loadSongs(isRetry = false): Promise<void> {
    if (isDisposed) return;
    if (!isRetry && isLoadingSongs.value && hasLoadedInitialSongs.value) return;
    if (isChannel || (!artist.value?.name && !continuation.value)) {
      isLoadingSongs.value = false;
      hasLoadedInitialSongs.value = true;
      return;
    }
    isLoadingSongs.value = true;
    let willRetry = false;
    try {
      const resolvedArtistId = artist.value?.id || id;
      const data = await $fetch<PaginatedSongs>('/api/artist/songs', {
        headers,
        query: {
          artistId: resolvedArtistId,
          q: artist.value?.name,
          continuation: continuation.value || undefined
        }
      });
      if (isDisposed) return;
      if (data.items) {
        const seenIds = new Set<string>();
        const seenKeys = new Set<string>();
        for (const existing of allSongs.value) {
          seenIds.add(existing.id);
          seenKeys.add(buildDedupKey(existing));
        }

        const newItems = data.items.filter((item) => {
          if (seenIds.has(item.id)) return false;
          const itemKey = buildDedupKey(item);
          if (seenKeys.has(itemKey)) return false;
          if (!isTrackByArtist(item, resolvedArtistId, artist.value?.name)) return false;
          seenIds.add(item.id);
          seenKeys.add(itemKey);
          return true;
        });
        allSongs.value.push(...newItems);

        if (newItems.length === 0 && data.continuation && retryCount.value < 3) {
          continuation.value = data.continuation;
          retryCount.value++;
          willRetry = true;
          if (retryTimeout) clearTimeout(retryTimeout);
          retryTimeout = setTimeout(() => {
            retryTimeout = null;
            void loadSongs(true);
          }, 50);
          return;
        }
        if (newItems.length === 0 && retryCount.value >= 3) {
          continuation.value = null;
          retryCount.value = 0;
          return;
        }
        retryCount.value = 0;
      }
      continuation.value = data.continuation || null;
    } catch {
      void 0;
    } finally {
      if (!willRetry) {
        isLoadingSongs.value = false;
        hasLoadedInitialSongs.value = true;
      }
    }
  }

  function onPlayArtist() {
    if (!artist.value) return;

    const sourceSongs =
      artist.value.topSongs?.length > 0 ? artist.value.topSongs.slice(0, 10) : allSongs.value;
    if (sourceSongs.length === 0) return;

    if (
      isArtistPlaying.value ||
      (currentTrack.value &&
        sourceSongs.some((t: SearchResult) => t.id === currentTrack.value?.videoId))
    ) {
      togglePlay();
      return;
    }

    const queue: Track[] = sourceSongs.map((t: SearchResult) => ({
      videoId: t.id,
      title: t.title,
      artist: t.artist,
      artists: t.artists,
      artistId: t.artistId,
      thumbnailUrl: t.thumbnailUrl,
      durationSeconds: t.durationSeconds || 0
    }));

    playQueue(queue);
  }

  function onPlayTopSong(track: TrackListItem, index: number) {
    if (!artist.value?.topSongs) return;
    const tracksToPlay: Track[] = artist.value.topSongs.slice(0, 10).map((t: SearchResult) => ({
      videoId: t.id,
      title: t.title,
      artist: t.artist,
      artists: t.artists,
      artistId: t.artistId,
      thumbnailUrl: t.thumbnailUrl,
      durationSeconds: t.durationSeconds || 0
    }));
    const resolvedIndex = tracksToPlay.findIndex((t) => t.videoId === track.id);
    playQueue(tracksToPlay, resolvedIndex >= 0 ? resolvedIndex : index);
  }

  function onPlaySong(track: TrackListItem, index: number) {
    const tracksToPlay: Track[] = allSongs.value.map((t: SearchResult) => ({
      videoId: t.id,
      title: t.title,
      artist: t.artist,
      artists: t.artists,
      artistId: t.artistId,
      thumbnailUrl: t.thumbnailUrl,
      durationSeconds: t.durationSeconds || 0
    }));
    const resolvedIndex = allSongs.value.findIndex((t) => t.id === track.id);
    playQueue(tracksToPlay, resolvedIndex >= 0 ? resolvedIndex : index);
  }

  async function onPlayAlbumSong(result: SearchResult) {
    try {
      const album = await $fetch<AlbumDetail>('/api/album', {
        headers,
        query: { id: result.id }
      });
      if (!album.tracks || album.tracks.length === 0) return;
      const tracksToPlay: Track[] = album.tracks.map((t: SearchResult) => ({
        videoId: t.id,
        title: t.title,
        artist: t.artist || album.artist,
        artists: t.artists,
        artistId: t.artistId || id,
        thumbnailUrl: t.thumbnailUrl || album.thumbnailUrl,
        durationSeconds: t.durationSeconds || 0
      }));
      playQueue(tracksToPlay, 0);
    } catch {
      void 0;
    }
  }

  function onScroll(event: Event) {
    const el = event.target as HTMLElement;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 200) {
      if (continuation.value && !isLoadingSongs.value) {
        loadSongs();
      }
    }
  }

  watch(
    artist,
    (newVal) => {
      if (newVal && allSongs.value.length === 0) {
        loadSongs();
      }
    },
    { immediate: true }
  );

  return {
    artist,
    status,
    error,
    allSongs,
    isLoadingSongs,
    hasLoadedInitialSongs,
    isArtistPlaying,
    isArtistLoading,
    mappedTopSongs,
    mappedAllSongs,
    onPlayArtist,
    onPlayTopSong,
    onPlaySong,
    onPlayAlbumSong,
    onScroll
  };
}
