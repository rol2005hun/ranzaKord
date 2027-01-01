import type { DeckId, DeckState, TrackFeatures, Waveform } from '../types/dj.types';
import type { Track } from '@/features/player/types/player.types';

function createDeckState(): DeckState {
  return {
    track: null,
    status: 'empty',
    progress: 0,
    isPlaying: false,
    isSynced: false,
    tempo: 0,
    volume: 0.85,
    knobs: { high: 0, mid: 0, low: 0, filter: 0 },
    loopBeats: 0,
    position: 0,
    duration: 0,
    features: null,
    cues: null,
    bars: [],
    overview: []
  };
}

export const useDjStore = defineStore('dj', () => {
  const decks = reactive<Record<DeckId, DeckState>>({
    a: createDeckState(),
    b: createDeckState()
  });
  const waveforms = shallowReactive<Record<DeckId, Waveform | null>>({ a: null, b: null });
  const crossfade = ref(0.5);
  const isAutoMixing = ref(false);
  const library = useDjLibraryStore();
  const { knownFeatures, sharedFeatures, sourceId } = storeToRefs(library);
  const crateIds = shallowRef<string[]>([]);
  const crateTracks = shallowRef<Track[]>([]);
  const usedIds = ref<string[]>([]);

  const liveDeck = computed<DeckId>(() => {
    if (decks.a.isPlaying !== decks.b.isPlaying) return decks.a.isPlaying ? 'a' : 'b';
    if ((decks.a.status === 'ready') !== (decks.b.status === 'ready')) {
      return decks.a.status === 'ready' ? 'a' : 'b';
    }
    return crossfade.value <= 0.5 ? 'a' : 'b';
  });

  function resetDeck(id: DeckId, changes: Partial<DeckState> = {}): void {
    const { volume } = decks[id];
    waveforms[id] = null;
    Object.assign(decks[id], createDeckState(), { volume }, changes);
  }

  function setCrate(tracks: Track[]): void {
    crateIds.value = tracks.map(({ videoId }) => videoId);
    crateTracks.value = tracks;
  }

  function addCrateTracks(tracks: Track[]): void {
    const known = [...crateTracks.value, ...tracks].map((track) => [track.videoId, track] as const);
    crateTracks.value = [...new Map(known).values()];
  }

  function getFeatures(videoId: string): TrackFeatures | null {
    return knownFeatures.value[videoId] ?? sharedFeatures.value[videoId] ?? null;
  }

  function markUsed(videoId: string): void {
    if (!usedIds.value.includes(videoId)) usedIds.value.push(videoId);
  }

  return {
    decks,
    waveforms,
    crossfade,
    isAutoMixing,
    knownFeatures,
    sourceId,
    crateIds,
    crateTracks,
    usedIds,
    liveDeck,
    resetDeck,
    setCrate,
    addCrateTracks,
    getFeatures,
    rememberFeatures: library.rememberFeatures,
    markUsed
  };
});
