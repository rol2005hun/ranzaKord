import { loadTrackAudio } from '../utils/trackAudio';
import { analyzeTrack } from '../utils/trackAnalysis';
import { getMatch, sortByMatch } from '../utils/matching';

import type { CrateItem, CrateSource } from '../types/dj.types';
import type { Track } from '@/features/player/types/player.types';
import type { PlaylistTrack } from '@/features/playlists/types/playlists.types';

const QUEUE_ID = 'queue';
const PLAYLIST_LIMIT = 300;
const MAX_ANALYZED_SECONDS = 900;

const isLoading = ref(false);
const analyzed = ref(0);
const toAnalyze = ref(0);
let analysis: AbortController | null = null;
let requestedSource = '';

function toTrack({ durationMs, ...track }: PlaylistTrack): Track {
  return {
    videoId: track.videoId,
    title: track.title,
    artist: track.artist,
    artistId: track.artistId,
    thumbnailUrl: track.thumbnailUrl,
    durationSeconds: Math.round(durationMs / 1000)
  };
}

export function useDjCrate() {
  const store = useDjStore();
  const playerStore = usePlayerStore();
  const playlistsStore = usePlaylistsStore();
  const { t } = useNuxtApp().$i18n;

  const sources = computed<CrateSource[]>(() => [
    { value: QUEUE_ID, label: t('dj.crate.queue') },
    ...[...playlistsStore.playlists, ...playlistsStore.sharedPlaylists].map(({ id, name }) => ({
      value: id,
      label: name
    }))
  ]);

  const queueTracks = computed<Track[]>(() => {
    const { currentTrack, queue } = playerStore;
    const tracks = currentTrack ? [currentTrack, ...queue] : queue;
    return [...new Map(tracks.map((track) => [track.videoId, track])).values()];
  });

  const items = computed<CrateItem[]>(() => {
    const live = store.decks[store.liveDeck];
    const onDecks = [store.decks.a.track?.videoId, store.decks.b.track?.videoId];
    return sortByMatch(
      store.crateTracks
        .filter(({ videoId }) => !onDecks.includes(videoId))
        .map((track) => {
          const features = store.getFeatures(track.videoId);
          return { track, features, match: getMatch(features, live.features, live.tempo) };
        })
    );
  });

  const unknownTracks = computed(() =>
    store.crateTracks.filter(
      ({ videoId, durationSeconds }) =>
        !store.getFeatures(videoId) && durationSeconds <= MAX_ANALYZED_SECONDS
    )
  );
  const isAnalyzing = computed(() => toAnalyze.value > 0);

  async function loadSource(id: string): Promise<void> {
    stopAnalysis();
    store.sourceId = id;
    requestedSource = id;
    if (id === QUEUE_ID) {
      isLoading.value = false;
      store.crateTracks = queueTracks.value;
      return;
    }
    isLoading.value = true;
    const detail = await playlistsStore.fetchDetail(id, { limit: PLAYLIST_LIMIT });
    if (requestedSource !== id) return;
    isLoading.value = false;
    store.crateTracks = (detail?.tracks ?? []).map(toTrack);
  }

  function getNextTrack(skippedIds: string[] = []): Track | null {
    const candidates = items.value.filter(({ track }) => !skippedIds.includes(track.videoId));
    const fresh = candidates.find(({ track }) => !store.usedIds.includes(track.videoId));
    return (fresh ?? candidates[0])?.track ?? null;
  }

  function stopAnalysis(): void {
    analysis?.abort();
    analysis = null;
    toAnalyze.value = 0;
  }

  async function analyzeAll(): Promise<void> {
    stopAnalysis();
    const request = new AbortController();
    analysis = request;
    const tracks = unknownTracks.value;
    analyzed.value = 0;
    toAnalyze.value = tracks.length;
    for (const track of tracks) {
      try {
        const buffer = await loadTrackAudio(track, () => {}, request.signal);
        const { bpm, firstBeat, key } = await analyzeTrack(buffer);
        store.rememberFeatures(track.videoId, { bpm, firstBeat, key });
      } catch (error) {
        if (!request.signal.aborted) {
          console.warn('[DJ] Analyzing a track failed', { trackId: track.videoId, error });
        }
      }
      if (request.signal.aborted) return;
      analyzed.value++;
    }
    stopAnalysis();
  }

  return {
    sources,
    items,
    queueTracks,
    unknownTracks,
    isLoading: readonly(isLoading),
    isAnalyzing,
    analyzed: readonly(analyzed),
    toAnalyze: readonly(toAnalyze),
    loadSource,
    getNextTrack,
    analyzeAll,
    stopAnalysis
  };
}
