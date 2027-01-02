import { getPlayerRemote } from '@/features/player/utils/playerRemote';

import {
  getDeckPosition,
  playDeck,
  seekDeck,
  setCrossfade,
  setDeckBuffer,
  setDeckEcho,
  setDeckKnob,
  setDeckLoop,
  setDeckRate,
  setDeckVolume,
  setRiser,
  START_DELAY,
  stopDeck
} from '../utils/djEngine';
import { alignToBeat, getBeat, getSyncTempo } from '../utils/matching';
import { analyzeTrack } from '../utils/trackAnalysis';
import { loadTrackAudio } from '../utils/trackAudio';

import type { CueId, DeckId, KnobId, MixState } from '../types/dj.types';
import type { Track } from '@/features/player/types/player.types';

const MAX_TRACK_SECONDS = 900;
const KNOBS: KnobId[] = ['high', 'mid', 'low', 'filter'];

const loads: Record<DeckId, AbortController | null> = { a: null, b: null };

export function getOtherDeck(id: DeckId): DeckId {
  return id === 'a' ? 'b' : 'a';
}

export function useDj() {
  const store = useDjStore();
  const library = useDjLibraryStore();
  const player = usePlayer();
  const toast = useToast();
  const { t } = useNuxtApp().$i18n;

  function isBlockedByRoom(): boolean {
    if (!getPlayerRemote()) return false;
    toast.info(t('dj.errors.room'));
    return true;
  }

  function getLiveBpm(id: DeckId): number | null {
    const { features, tempo } = store.decks[id];
    return features ? features.bpm * (1 + tempo / 100) : null;
  }

  function setSpeed(id: DeckId, speed = 1): void {
    const rate = 1 + store.decks[id].tempo / 100;
    setDeckRate(id, rate * speed, library.hasKeyLock ? 1 / rate : 1);
  }

  function applyTempo(id: DeckId, tempo: number): void {
    store.decks[id].tempo = tempo;
    setSpeed(id);
  }

  function getAlignedPosition(id: DeckId, position: number): number {
    const deck = store.decks[id];
    const other = store.decks[getOtherDeck(id)];
    const isLinked = deck.isSynced || other.isSynced;
    if (!isLinked || !other.isPlaying || !deck.features || !other.features) return position;
    const otherPosition = getDeckPosition(getOtherDeck(id), START_DELAY);
    const aligned = alignToBeat(position, deck.features, otherPosition, other.features);
    return aligned < deck.duration ? aligned : position;
  }

  function jump(id: DeckId, position: number): void {
    seekDeck(id, position);
    store.decks[id].position = position;
  }

  function sync(id: DeckId): boolean {
    const deck = store.decks[id];
    const target = getLiveBpm(getOtherDeck(id));
    if (!deck.features || !target) return false;
    const tempo = getSyncTempo(deck.features.bpm, target);
    if (tempo === null) return false;
    applyTempo(id, tempo);
    deck.isSynced = true;
    store.decks[getOtherDeck(id)].isSynced = false;
    if (deck.isPlaying && !deck.loopBeats) {
      jump(id, getAlignedPosition(id, getDeckPosition(id, START_DELAY)));
    }
    return true;
  }

  function toggleSync(id: DeckId): void {
    const deck = store.decks[id];
    if (deck.isSynced) {
      deck.isSynced = false;
    } else if (!sync(id)) {
      toast.info(t('dj.errors.tooFar'));
    }
  }

  function setTempo(id: DeckId, tempo: number): void {
    const other = getOtherDeck(id);
    store.decks[id].isSynced = false;
    applyTempo(id, tempo);
    const follower = store.decks[other];
    const target = getLiveBpm(id);
    if (!follower.isSynced || !follower.features || !target) return;
    const next = getSyncTempo(follower.features.bpm, target);
    if (next === null) follower.isSynced = false;
    else applyTempo(other, next);
  }

  function clearLoop(id: DeckId): void {
    if (!store.decks[id].loopBeats) return;
    store.decks[id].loopBeats = 0;
    setDeckLoop(id, null);
  }

  function toggleLoop(id: DeckId, beats: number): void {
    const deck = store.decks[id];
    if (!deck.features || deck.loopBeats === beats) {
      clearLoop(id);
      return;
    }
    const length = 60 / deck.features.bpm;
    const beat = Math.floor(getBeat(getDeckPosition(id), deck.features));
    const start = Math.max(0, deck.features.firstBeat + beat * length);
    const end = start + beats * length;
    if (end > deck.duration) return;
    deck.loopBeats = beats;
    setDeckLoop(id, { start, end });
  }

  function rollLoop(id: DeckId, start: number, beats: number): void {
    const deck = store.decks[id];
    if (!deck.features || deck.loopBeats === beats) return;
    if (beats === 0) {
      clearLoop(id);
      return;
    }
    deck.loopBeats = beats;
    setDeckLoop(id, { start, end: start + (beats * 60) / deck.features.bpm });
  }

  function seek(id: DeckId, position: number): void {
    const deck = store.decks[id];
    if (deck.status !== 'ready') return;
    clearLoop(id);
    const limited = Math.min(Math.max(0, position), Math.max(0, deck.duration - 0.1));
    jump(id, deck.isPlaying ? getAlignedPosition(id, limited) : limited);
  }

  function goToCue(id: DeckId, cue: CueId): void {
    const { cues } = store.decks[id];
    if (cues) seek(id, cues[cue]);
  }

  function play(id: DeckId): void {
    const deck = store.decks[id];
    if (deck.status !== 'ready' || deck.isPlaying || isBlockedByRoom()) return;
    if (player.isPlaying.value) player.pause();
    const position = getAlignedPosition(id, getDeckPosition(id));
    playDeck(id, position);
    deck.position = position;
    deck.isPlaying = true;
    if (deck.track) store.markUsed(deck.track.videoId);
  }

  function pause(id: DeckId): void {
    stopDeck(id);
    store.decks[id].isPlaying = false;
    store.decks[id].position = getDeckPosition(id);
  }

  function toggle(id: DeckId): void {
    if (store.decks[id].isPlaying) pause(id);
    else play(id);
  }

  function cue(id: DeckId): void {
    pause(id);
    seek(id, store.decks[id].cues?.start ?? 0);
  }

  function pauseAll(): void {
    pause('a');
    pause('b');
  }

  function setVolume(id: DeckId, volume: number): void {
    store.decks[id].volume = volume;
    setDeckVolume(id, volume);
  }

  function setKnob(id: DeckId, knob: KnobId, value: number): void {
    if (store.decks[id].knobs[knob] === value) return;
    store.decks[id].knobs[knob] = value;
    setDeckKnob(id, knob, value);
  }

  function moveCrossfade(position: number): void {
    if (store.crossfade === position) return;
    store.crossfade = position;
    setCrossfade(position);
  }

  function applyEffects(
    id: DeckId,
    { echo, riser, speed }: Pick<MixState, 'echo' | 'riser' | 'speed'>,
    beatSeconds: number
  ): void {
    setDeckEcho(id, echo, beatSeconds);
    setRiser(riser);
    setSpeed(id, speed);
  }

  function applyMixer(): void {
    for (const id of ['a', 'b'] as const) {
      setDeckVolume(id, store.decks[id].volume);
      for (const knob of KNOBS) setDeckKnob(id, knob, store.decks[id].knobs[knob]);
    }
    setCrossfade(store.crossfade);
  }

  function unload(id: DeckId): void {
    loads[id]?.abort();
    loads[id] = null;
    setDeckBuffer(id, null);
    store.resetDeck(id);
  }

  async function load(id: DeckId, track: Track): Promise<boolean> {
    if (isBlockedByRoom()) return false;
    library.removePlanned(track.videoId);
    if (track.durationSeconds > MAX_TRACK_SECONDS) {
      toast.info(t('dj.errors.tooLong'));
      return false;
    }
    unload(id);
    const request = new AbortController();
    loads[id] = request;
    store.resetDeck(id, {
      track,
      status: 'loading',
      features: store.getFeatures(track.videoId)
    });
    const deck = store.decks[id];
    try {
      const buffer = await loadTrackAudio(
        track,
        (progress) => {
          if (!request.signal.aborted) deck.progress = progress;
        },
        request.signal
      );
      request.signal.throwIfAborted();
      deck.progress = 100;
      const analysis = await analyzeTrack(buffer, store.getFeatures(track.videoId));
      request.signal.throwIfAborted();
      const { bpm, firstBeat, key, energy, drop, waveform, overview, cues, bars, gain } = analysis;
      const features = { bpm, firstBeat, key, energy, drop };
      store.rememberFeatures(track.videoId, features);
      void library.share(track.videoId, features);
      setDeckBuffer(id, buffer, gain);
      for (const knob of KNOBS) setDeckKnob(id, knob, 0);
      store.waveforms[id] = waveform;
      Object.assign(deck, {
        status: 'ready',
        duration: buffer.duration,
        features,
        overview,
        cues,
        bars
      });
      jump(id, cues.start);
      if (store.decks[getOtherDeck(id)].status === 'ready') sync(id);
      return true;
    } catch (error) {
      if (request.signal.aborted) return false;
      console.warn('[DJ] Loading a track failed', { trackId: track.videoId, error });
      deck.status = 'error';
      toast.danger(t('dj.errors.load', { title: track.title }));
      return false;
    }
  }

  return {
    setSpeed,
    load,
    unload,
    play,
    pause,
    pauseAll,
    toggle,
    cue,
    seek,
    goToCue,
    sync,
    toggleSync,
    setTempo,
    toggleLoop,
    rollLoop,
    setVolume,
    setKnob,
    applyEffects,
    moveCrossfade,
    applyMixer,
    getLiveBpm
  };
}
