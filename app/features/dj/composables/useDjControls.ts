import type { ControlId, CueId, DeckId, KnobId, MoveDetails, UserMoveId } from '../types/dj.types';
import type { Track } from '@/features/player/types/player.types';

export function useDjControls() {
  const store = useDjStore();
  const hands = useDjHandsStore();
  const dj = useDj();
  const autoMix = useDjAutoMix();

  function note(move: UserMoveId, details: MoveDetails = {}): void {
    if (!store.isAutoMixing) return;
    hands.noteUser();
    hands.addMove({ actor: 'user', move, ...details });
  }

  function claim(control: ControlId): void {
    if (store.isAutoMixing) hands.claim(control);
  }

  function setKnob(id: DeckId, knob: KnobId, value: number): void {
    claim(`${id}-${knob}`);
    note('knob', { deck: id, knob });
    dj.setKnob(id, knob, value);
  }

  function setVolume(id: DeckId, volume: number): void {
    claim(`${id}-volume`);
    note('volume', { deck: id });
    dj.setVolume(id, volume);
  }

  function moveCrossfade(position: number): void {
    claim('crossfade');
    note('crossfade');
    dj.moveCrossfade(position);
  }

  function toggle(id: DeckId): void {
    const { isPlaying } = store.decks[id];
    note(isPlaying ? 'pause' : 'play', { deck: id });
    if (!isPlaying) autoMix.handOver();
    dj.toggle(id);
    hands.isHeld = store.isAutoMixing && !store.decks.a.isPlaying && !store.decks.b.isPlaying;
  }

  function cue(id: DeckId): void {
    note('cue', { deck: id });
    autoMix.handOver();
    dj.cue(id);
    hands.isHeld = store.isAutoMixing && !store.decks.a.isPlaying && !store.decks.b.isPlaying;
  }

  function seek(id: DeckId, position: number): void {
    note('seek', { deck: id });
    autoMix.handOver();
    dj.seek(id, position);
  }

  function goToCue(id: DeckId, cueId: CueId): void {
    note('seek', { deck: id });
    autoMix.handOver();
    dj.goToCue(id, cueId);
  }

  function toggleSync(id: DeckId): void {
    note('sync', { deck: id });
    autoMix.handOver();
    dj.toggleSync(id);
  }

  function setTempo(id: DeckId, tempo: number): void {
    note('tempo', { deck: id });
    autoMix.handOver();
    dj.setTempo(id, tempo);
  }

  function toggleLoop(id: DeckId, beats: number): void {
    note('loop', { deck: id, beats });
    autoMix.handOver();
    dj.toggleLoop(id, beats);
    if (store.decks[id].loopBeats > 0) claim(`${id}-loop`);
    else hands.release(`${id}-loop`);
  }

  function load(id: DeckId, track: Track): Promise<boolean> {
    note('load', { deck: id, title: track.title });
    autoMix.handOver();
    hands.releaseDeck(id);
    return dj.load(id, track);
  }

  return {
    getLiveBpm: dj.getLiveBpm,
    setKnob,
    setVolume,
    moveCrossfade,
    toggle,
    cue,
    seek,
    goToCue,
    toggleSync,
    setTempo,
    toggleLoop,
    load
  };
}
