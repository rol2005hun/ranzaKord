import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import DjCrate from '@/features/dj/components/DjCrate.vue';
import DjView from '@/features/dj/components/DjView.vue';
import { useDj } from '@/features/dj/composables/useDj';
import { useDjCrate } from '@/features/dj/composables/useDjCrate';
import { useDjAutoMix } from '@/features/dj/composables/useDjAutoMix';
import { useDjControls } from '@/features/dj/composables/useDjControls';
import { useDjHandsStore } from '@/features/dj/stores/useDjHandsStore';
import { useDjLibraryStore } from '@/features/dj/stores/useDjLibraryStore';
import { useDjStore } from '@/features/dj/stores/useDjStore';
import { useActivePlayback } from '@/features/player/composables/useActivePlayback';
import { usePlayerStore } from '@/features/player/stores/usePlayerStore';
import { usePlaylistsStore } from '@/features/playlists/stores/usePlaylistsStore';

import type { DeckId, TrackFeatures } from '@/features/dj/types/dj.types';
import type { Track } from '@/features/player/types/player.types';
import type {
  PlaylistDetail,
  PlaylistSummary,
  PlaylistTrack
} from '@/features/playlists/types/playlists.types';

const engine = vi.hoisted(() => ({
  setDeckRate: vi.fn(),
  setDeckLoop: vi.fn(),
  playDeck: vi.fn(),
  position: 0,
  positions: {} as Partial<Record<string, number>>
}));

vi.mock('@/features/dj/utils/djEngine', () => ({
  START_DELAY: 0,
  setDeckRate: engine.setDeckRate,
  setDeckLoop: engine.setDeckLoop,
  playDeck: engine.playDeck,
  getDeckPosition: (id: string) => engine.positions[id] ?? engine.position,
  getDeckLevel: () => 0,
  seekDeck: vi.fn(),
  setCrossfade: vi.fn(),
  setDeckBuffer: vi.fn(),
  setDeckEcho: vi.fn(),
  setDeckEndedListener: vi.fn(),
  setDeckKnob: vi.fn(),
  setDeckVolume: vi.fn(),
  setEngineOutput: vi.fn().mockResolvedValue(undefined),
  setMasterVolume: vi.fn(),
  setRiser: vi.fn(),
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

function createPlaylistTracks(count: number): PlaylistTrack[] {
  return Array.from({ length: count }, (_, index) => ({
    ...createTrack(`${index}`),
    durationMs: 200_000,
    addedAt: ''
  }));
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
    store.setCrate([]);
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

  it('puts matching tracks first', () => {
    const store = useDjStore();
    store.setCrate(['far', 'near', 'unknown'].map(createTrack));
    store.rememberFeatures('far', { bpm: 90, firstBeat: 0, key: '2B' });
    store.rememberFeatures('near', { bpm: 121, firstBeat: 0, key: '8A' });
    expect(useDjCrate().items.value.map(({ videoId }) => videoId)).toEqual([
      'near',
      'unknown',
      'far'
    ]);
  });

  it('picks a random next track that was not used yet', async () => {
    const store = useDjStore();
    store.setCrate(['one', 'two', 'three'].map(createTrack));
    store.markUsed('two');
    const random = vi.spyOn(Math, 'random');
    const { getNextTrack } = useDjCrate();
    random.mockReturnValueOnce(0.1).mockReturnValueOnce(0.9);
    expect((await getNextTrack())?.videoId).toBe('one');
    random.mockReturnValueOnce(0.9).mockReturnValueOnce(0.1);
    expect((await getNextTrack())?.videoId).toBe('three');
    random.mockRestore();
  });

  it('prefers fitting tracks but sometimes tries an unknown one', async () => {
    const store = useDjStore();
    store.setCrate(['clash', 'unknown', 'fit', 'far'].map(createTrack));
    store.rememberFeatures('clash', { bpm: 120, firstBeat: 0, key: '2B' });
    store.rememberFeatures('fit', { bpm: 121, firstBeat: 0, key: '8A' });
    store.rememberFeatures('far', { bpm: 90, firstBeat: 0, key: '8A' });
    const random = vi.spyOn(Math, 'random');
    const { getNextTrack } = useDjCrate();
    random.mockReturnValue(0.5);
    expect((await getNextTrack())?.videoId).toBe('fit');
    random.mockReturnValue(0.1);
    expect((await getNextTrack())?.videoId).toBe('unknown');
    random.mockRestore();
  });

  it('plays the planned tracks first, in the order set by the user', async () => {
    const library = useDjLibraryStore();
    useDjStore().setCrate(['one', 'two'].map(createTrack));
    const wrapper = await mountSuspended(DjCrate);
    for (const id of ['x', 'y', 'z']) library.addPlanned(createTrack(id));
    await wrapper.find('tbody .dj-crate__load').trigger('click');
    const getIds = () => library.plannedTracks.map(({ videoId }) => videoId);
    expect(getIds()).toEqual(['x', 'y', 'z', 'one']);

    const handles = wrapper.findAll('.dj-plan__handle:not(.dj-plan__remove)');
    await handles[2]?.trigger('keydown', { key: 'ArrowUp' });
    library.movePlanned('one', 0);
    expect(getIds()).toEqual(['one', 'x', 'z', 'y']);

    const { getNextTrack } = useDjCrate();
    expect((await getNextTrack())?.videoId).toBe('one');
    expect((await getNextTrack(['one']))?.videoId).toBe('x');
    void useDj().load('a', createTrack('one'));
    useDj().unload('a');
    expect(getIds()).toEqual(['x', 'z', 'y']);
    library.clearPlanned();
    wrapper.unmount();
  });

  it('avoids very long tracks as the next one', async () => {
    const long = { ...createTrack('long'), durationSeconds: 3600 };
    useDjStore().setCrate([long, createTrack('short')]);
    expect((await useDjCrate().getNextTrack())?.videoId).toBe('short');
  });

  it('filters the list by the search words', async () => {
    useDjStore().setCrate(['one', 'two'].map(createTrack));
    const wrapper = await mountSuspended(DjCrate);
    await wrapper.find('input[type="search"]').setValue('two');
    expect(wrapper.findAll('tbody .app-song-link')).toHaveLength(1);
    expect(wrapper.text()).toContain('Title two');
    wrapper.unmount();
  });

  it('takes over the music and the media controls while it is open', async () => {
    const playerStore = usePlayerStore();
    const playback = useActivePlayback();
    playerStore.currentTrack = createTrack('song');
    expect(playback.track.value?.videoId).toBe('song');

    const wrapper = await mountSuspended(DjView);
    fillDeck('a', { bpm: 120, firstBeat: 0, key: '8A', energy: 0.5, drop: 0 });
    expect(playback.track.value?.videoId).toBe('deck-a');
    playback.play();
    expect(useDjStore().decks.a.isPlaying).toBe(true);
    expect(playback.isPlaying.value).toBe(true);
    playback.pause();
    expect(useDjStore().decks.a.isPlaying).toBe(false);

    wrapper.unmount();
    expect(playback.track.value?.videoId).toBe('song');
    playerStore.currentTrack = null;
    useDjStore().resetDeck('a');
  });

  describe('with a long playlist', () => {
    const tracks = createPlaylistTracks(450);

    function openPlaylist() {
      const playlists = usePlaylistsStore();
      playlists.playlists = [
        { id: 'big', name: 'Big', trackIds: tracks.map(({ videoId }) => videoId) }
      ] as PlaylistSummary[];
      playlists.isLoading = false;
      const fetchDetail = vi
        .spyOn(playlists, 'fetchDetail')
        .mockImplementation(async (_id, { offset = 0, limit = 450, search = '' } = {}) => {
          const found = tracks.filter(({ title }) => title.includes(search));
          return { tracks: found.slice(offset, offset + limit) } as PlaylistDetail;
        });
      useDjCrate().loadSource('big');
      return fetchDetail;
    }

    afterEach(() => {
      vi.restoreAllMocks();
      usePlaylistsStore().playlists = [];
      useDjCrate().loadSource('queue');
    });

    it('fetches only the visible rows, once the list stands still', async () => {
      const fetchDetail = openPlaylist();
      const wrapper = await mountSuspended(DjCrate);
      expect(wrapper.find('table').attributes('aria-rowcount')).toBe('451');
      expect(wrapper.find('.app-skeleton').exists()).toBe(true);
      expect(fetchDetail).not.toHaveBeenCalled();
      await vi.waitFor(() => expect(wrapper.text()).toContain('Title 0'));
      expect(fetchDetail.mock.calls).toEqual([['big', { offset: 0, limit: 50 }]]);
      wrapper.unmount();
    });

    it('fetches the page of a random track that is far down the list', async () => {
      const fetchDetail = openPlaylist();
      useDjStore().usedIds = tracks.map(({ videoId }) => videoId).filter((id) => id !== '320');
      expect((await useDjCrate().getNextTrack())?.videoId).toBe('320');
      expect(fetchDetail).toHaveBeenCalledWith('big', { offset: 300, limit: 50 });
      expect(useDjStore().crateIds).toHaveLength(450);
    });

    it('searches in tracks that are not loaded yet', async () => {
      openPlaylist();
      const wrapper = await mountSuspended(DjCrate);
      await wrapper.find('input[type="search"]').setValue('Title 444');
      await vi.waitFor(() => expect(wrapper.find('tbody').text()).toContain('Title 444'));
      wrapper.unmount();
    });

    it('finds songs outside the playlist and loads them', async () => {
      const unregister = registerEndpoint('/api/search', () => [
        { id: 'new-song', type: 'song', title: 'Somewhere Else', artist: 'X', thumbnailUrl: '' },
        { id: 'new-video', type: 'video', title: 'Somewhere Remix', artist: 'Y', thumbnailUrl: '' }
      ]);
      openPlaylist();
      const wrapper = await mountSuspended(DjCrate);
      await wrapper.find('input[type="search"]').setValue('somewhere');
      expect(wrapper.find('.dj-crate__button-bone').exists()).toBe(true);
      await vi.waitFor(() => expect(wrapper.find('tbody').text()).toContain('Somewhere Else'));
      expect(wrapper.find('.dj-crate__button-bone').exists()).toBe(false);
      expect(wrapper.findAll('.dj-crate__group')).toHaveLength(2);
      expect(wrapper.text().indexOf('Somewhere Else')).toBeLessThan(
        wrapper.text().indexOf('Somewhere Remix')
      );
      expect(wrapper.find('.app-song-link').attributes('href')).toContain(
        '/search?q=X+Somewhere+Else'
      );
      expect(wrapper.find('.app-track-artists__link').attributes('href')).toBe('/artist/X');
      await wrapper.findAll('tbody .dj-crate__load')[1]?.trigger('click');
      expect(wrapper.emitted('load')).toEqual([['a']]);

      const toggle = wrapper.find('.dj-crate__toggle');
      await toggle.trigger('click');
      expect(toggle.attributes('aria-expanded')).toBe('false');
      expect(wrapper.text()).not.toContain('Somewhere Else');
      expect(wrapper.text()).toContain('Somewhere Remix');
      await toggle.trigger('click');
      expect(wrapper.text()).toContain('Somewhere Else');
      unregister();
      wrapper.unmount();
    });

    it('does not search in another list after the page was closed', async () => {
      const wrapper = await mountSuspended(DjCrate);
      await wrapper.find('input[type="search"]').setValue('Title 1');
      wrapper.unmount();
      const fetchDetail = openPlaylist();
      await new Promise((resolve) => setTimeout(resolve, 400));
      expect(fetchDetail).not.toHaveBeenCalled();
    });

    it('shows every result after searching from far down the list', async () => {
      openPlaylist();
      const wrapper = await mountSuspended(DjCrate);
      const list = wrapper.find('.dj-crate__list');
      list.element.scrollTop = 20_000;
      await list.trigger('scroll');
      await wrapper.find('input[type="search"]').setValue('Title 44');
      await vi.waitFor(() => expect(wrapper.find('tbody').text()).toContain('Title 449'));
      expect(wrapper.findAll('tbody tr')).toHaveLength(11);
      wrapper.unmount();
    });

    it('tries a page again after a failure', async () => {
      const fetchDetail = openPlaylist();
      fetchDetail.mockResolvedValueOnce(null);
      const crate = useDjCrate();
      await crate.loadTracks(['60']);
      expect(useDjStore().crateTracks).toHaveLength(0);
      await crate.loadTracks(['60']);
      expect(useDjStore().crateTracks).toHaveLength(50);
    });
  });

  it('renders only the visible part of a long list', async () => {
    useDjStore().setCrate(Array.from({ length: 500 }, (_, index) => createTrack(`${index}`)));
    const wrapper = await mountSuspended(DjCrate);
    expect(wrapper.find('table').attributes('aria-rowcount')).toBe('501');
    expect(wrapper.findAll('tbody tr').length).toBeLessThan(60);
    wrapper.unmount();
  });

  it('shows both decks and plays one', async () => {
    const wrapper = await mountSuspended(DjView);
    expect(wrapper.findAll('.dj-deck')).toHaveLength(2);
    await wrapper.find('.dj-deck__play').trigger('click');
    expect(engine.playDeck).toHaveBeenCalledWith('a', expect.any(Number));
    wrapper.unmount();
  });

  it('suggests a fitting track for the other deck', async () => {
    const store = useDjStore();
    store.resetDeck('b');
    store.setCrate(['near', 'far'].map(createTrack));
    store.rememberFeatures('near', { bpm: 121, firstBeat: 0, key: '8A' });
    store.rememberFeatures('far', { bpm: 90, firstBeat: 0, key: '2B' });
    const wrapper = await mountSuspended(DjCrate);
    const suggestions = wrapper.findAll('button.dj-suggestions__item');
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0]?.text()).toContain('Title near');
    await suggestions[0]?.trigger('click');
    expect(wrapper.emitted('load')).toEqual([['b']]);
    wrapper.unmount();
  });

  describe('with the AI DJ', () => {
    const bars = Array.from({ length: 100 }, (_, index) => ({
      time: index * 2,
      energy: 1,
      energyBefore: 1,
      change: index === 20 ? 0.9 : 0,
      isPhrase: index % 4 === 0
    }));

    function startMix(): ReturnType<typeof useDjAutoMix> {
      const autoMix = useDjAutoMix();
      for (const id of ['a', 'b'] as const) useDjStore().decks[id].bars = bars;
      autoMix.start();
      vi.advanceTimersByTime(50);
      const plan = autoMix.plan.value;
      if (!plan) throw new Error('No plan');
      engine.positions.a = autoMix.getStart(plan);
      engine.positions.b = plan.entry - 8;
      vi.advanceTimersByTime(50);
      return autoMix;
    }

    beforeEach(() => {
      vi.useFakeTimers();
      engine.positions = {};
    });

    afterEach(() => {
      useDjAutoMix().stop();
      engine.positions = {};
      vi.useRealTimers();
    });

    it('shows what it does', () => {
      const autoMix = startMix();
      const hands = useDjHandsStore();
      expect(autoMix.isMixing.value).toBe(true);
      expect(hands.moves.map(({ move }) => move)).toEqual(
        expect.arrayContaining(['play', 'start', 'bassOut'])
      );
      expect(hands.getHand('b-low')).toEqual({ 'data-hand': 'ai' });
      vi.advanceTimersByTime(1000);
      expect(hands.getHand('b-low')).toEqual({});
    });

    it('gives up instead of retrying tracks that are too long', async () => {
      const store = useDjStore();
      store.resetDeck('b');
      store.setCrate(
        ['x', 'y', 'z', 'w'].map((id) => ({ ...createTrack(id), durationSeconds: 7200 }))
      );
      useDjAutoMix().start();
      await vi.advanceTimersByTimeAsync(1000);
      expect(store.isAutoMixing).toBe(false);
      expect(useDjHandsStore().moves.filter(({ move }) => move === 'load')).toHaveLength(3);
    });

    it('cuts the bass before a drop and brings it back on the beat', () => {
      const store = useDjStore();
      store.resetDeck('b');
      store.decks.a.bars = bars;
      useDjAutoMix().start();
      vi.advanceTimersByTime(9000);
      const { knobs } = store.decks.a;
      for (const position of [36.1, 39.4]) {
        engine.positions.a = position;
        vi.advanceTimersByTime(50);
      }
      expect(knobs.low).toBeLessThan(-0.8);
      expect(knobs.filter).toBeGreaterThan(0.3);
      engine.positions.a = 40;
      vi.advanceTimersByTime(50);
      expect([knobs.low, knobs.filter]).toEqual([0, 0]);
      expect(useDjHandsStore().moves.map(({ move }) => move)).toContain('accentBuild');
    });

    it('leaves a knob alone once the user has turned it', () => {
      startMix();
      useDjControls().setKnob('b', 'low', 0.4);
      vi.advanceTimersByTime(200);
      const { decks } = useDjStore();
      expect(decks.b.knobs.low).toBe(0.4);
      expect(useDjHandsStore().moves[0]).toMatchObject({ actor: 'user', knob: 'low' });
      useDjHandsStore().releaseAll();
      vi.advanceTimersByTime(50);
      expect(decks.b.knobs.low).toBe(-1);
    });

    it('gives up the transition when the user jumps in a track', () => {
      const autoMix = startMix();
      useDjControls().seek('b', 50);
      expect(autoMix.isMixing.value).toBe(false);
      expect(useDjStore().isAutoMixing).toBe(true);
      expect(useDjStore().decks.b.knobs.low).toBe(0);
    });

    it('stays paused until the user presses play', () => {
      startMix();
      useDjAutoMix().handOver();
      const { decks } = useDjStore();
      const controls = useDjControls();
      controls.toggle('b');
      controls.toggle('a');
      vi.advanceTimersByTime(500);
      expect([decks.a.isPlaying, decks.b.isPlaying]).toEqual([false, false]);
      controls.toggle('a');
      expect(decks.a.isPlaying).toBe(true);
      expect(useDjHandsStore().isHeld).toBe(false);
    });
  });
});
