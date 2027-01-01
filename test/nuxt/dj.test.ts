import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import DjCrate from '@/features/dj/components/DjCrate.vue';
import DjView from '@/features/dj/components/DjView.vue';
import { useDj } from '@/features/dj/composables/useDj';
import { useDjCrate } from '@/features/dj/composables/useDjCrate';
import { useDjStore } from '@/features/dj/stores/useDjStore';

import type { DeckId, TrackFeatures } from '@/features/dj/types/dj.types';
import type { Track } from '@/features/player/types/player.types';

const engine = vi.hoisted(() => ({
  setDeckRate: vi.fn(),
  setDeckLoop: vi.fn(),
  playDeck: vi.fn(),
  position: 0
}));

vi.mock('@/features/dj/utils/djEngine', () => ({
  START_DELAY: 0,
  setDeckRate: engine.setDeckRate,
  setDeckLoop: engine.setDeckLoop,
  playDeck: engine.playDeck,
  getDeckPosition: () => engine.position,
  getDeckLevel: () => 0,
  seekDeck: vi.fn(),
  setCrossfade: vi.fn(),
  setDeckBuffer: vi.fn(),
  setDeckEndedListener: vi.fn(),
  setDeckKnob: vi.fn(),
  setDeckVolume: vi.fn(),
  setEngineOutput: vi.fn().mockResolvedValue(undefined),
  setMasterVolume: vi.fn(),
  stopDeck: vi.fn(),
  suspendEngine: vi.fn()
}));

function createTrack(videoId: string): Track {
  return {
    videoId,
    title: `Title ${videoId}`,
    artist: 'Artist',
    thumbnailUrl: '',
    durationSeconds: 200
  };
}

function fillDeck(id: DeckId, features: TrackFeatures): void {
  useDjStore().resetDeck(id, {
    track: createTrack(`deck-${id}`),
    status: 'ready',
    duration: 200,
    features,
    cues: { start: 0, peak: 60, calm: 100, end: 180 }
  });
}

describe('DJ deck', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    engine.position = 0;
    const store = useDjStore();
    store.knownFeatures = {};
    store.crateTracks = [];
    store.usedIds = [];
    fillDeck('a', { bpm: 120, firstBeat: 0, key: '8A' });
    fillDeck('b', { bpm: 124, firstBeat: 0, key: '9A' });
  });

  afterEach(() => {
    useDjStore().resetDeck('a');
    useDjStore().resetDeck('b');
  });

  it('matches the tempo of the other deck', () => {
    const dj = useDj();
    dj.toggleSync('b');
    expect(dj.getLiveBpm('b')).toBeCloseTo(120);
    expect(useDjStore().decks.b.isSynced).toBe(true);
  });

  it('drags the synced deck along when the tempo changes', () => {
    const dj = useDj();
    dj.toggleSync('b');
    dj.setTempo('a', 3);
    expect(dj.getLiveBpm('b')).toBeCloseTo(123.6);
  });

  it('does not sync when the tempos are too far apart', () => {
    fillDeck('b', { bpm: 96, firstBeat: 0, key: '9A' });
    useDj().toggleSync('b');
    expect(useDjStore().decks.b).toMatchObject({ isSynced: false, tempo: 0 });
  });

  it('starts loops on a beat and turns them off again', () => {
    engine.position = 10.7;
    const dj = useDj();
    dj.toggleLoop('a', 4);
    expect(engine.setDeckLoop).toHaveBeenLastCalledWith('a', { start: 10.5, end: 12.5 });
    dj.toggleLoop('a', 4);
    expect(engine.setDeckLoop).toHaveBeenLastCalledWith('a', null);
  });

  it('puts matching tracks first and skips used ones', () => {
    const store = useDjStore();
    store.crateTracks = ['far', 'near', 'unknown'].map(createTrack);
    store.rememberFeatures('far', { bpm: 90, firstBeat: 0, key: '2B' });
    store.rememberFeatures('near', { bpm: 121, firstBeat: 0, key: '8A' });
    const crate = useDjCrate();
    expect(crate.items.value[0]?.track.videoId).toBe('near');
    expect(crate.getNextTrack()?.videoId).toBe('near');
    store.markUsed('near');
    expect(crate.getNextTrack()?.videoId).not.toBe('near');
  });

  it('filters the list by the search words', async () => {
    useDjStore().crateTracks = ['one', 'two'].map(createTrack);
    const wrapper = await mountSuspended(DjCrate);
    await wrapper.find('input[type="search"]').setValue('two');
    expect(wrapper.findAll('tbody tr')).toHaveLength(1);
    expect(wrapper.text()).toContain('Title two');
  });

  it('shows both decks and plays one', async () => {
    const wrapper = await mountSuspended(DjView);
    expect(wrapper.findAll('.dj-deck')).toHaveLength(2);
    await wrapper.find('.dj-deck__play').trigger('click');
    expect(engine.playDeck).toHaveBeenCalledWith('a', expect.any(Number));
    wrapper.unmount();
  });
});
