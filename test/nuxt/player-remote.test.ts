import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setPlayerRemote } from '@/features/player/utils/playerRemote';

import type { PlayerRemote, Track } from '@/features/player/types/player.types';

const toTrack = (videoId: string): Track => ({
  videoId,
  title: videoId,
  artist: 'Artist',
  thumbnailUrl: '',
  durationSeconds: 100
});

function createRemote(): PlayerRemote {
  return {
    toggle: vi.fn(),
    resume: vi.fn(),
    pause: vi.fn(),
    seek: vi.fn(),
    next: vi.fn(),
    onTrackEnded: vi.fn(),
    load: vi.fn(),
    add: vi.fn(),
    leave: vi.fn(),
    getNextTrack: vi.fn().mockReturnValue(null),
    canControl: vi.fn().mockReturnValue(true)
  };
}

describe('player remote', () => {
  let remote: PlayerRemote;

  beforeEach(() => {
    remote = createRemote();
    setPlayerRemote(remote);
  });

  afterEach(() => {
    setPlayerRemote(null);
  });

  it('sends every control to the room and leaves the own queue alone', async () => {
    const player = usePlayer();
    const store = usePlayerStore();
    store.setQueue([toTrack('own')]);
    const tracks = [toTrack('a'), toTrack('b')];

    player.togglePlay();
    player.pause();
    player.resume();
    player.seek(12);
    player.playPrev();
    player.playQueue(tracks, 1);
    player.addToQueue(toTrack('c'));
    await player.playNext();

    expect(remote.toggle).toHaveBeenCalledOnce();
    expect(remote.pause).toHaveBeenCalledOnce();
    expect(remote.resume).toHaveBeenCalledOnce();
    expect(vi.mocked(remote.seek).mock.calls).toEqual([[12], [0]]);
    expect(remote.load).toHaveBeenCalledWith(tracks, 1);
    expect(remote.add).toHaveBeenCalledWith(toTrack('c'));
    expect(remote.next).toHaveBeenCalledOnce();
    expect(store.queue.map(({ videoId }) => videoId)).toEqual(['own']);
  });

  it('toggles when the current track is chosen again', async () => {
    const player = usePlayer();
    usePlayerStore().setTrack(toTrack('a'));
    await player.playTrack(toTrack('a'));
    expect(remote.toggle).toHaveBeenCalledOnce();
    expect(remote.load).not.toHaveBeenCalled();
  });

  it('knows about the next track of the room', () => {
    const { hasNext } = usePlayer();
    expect(hasNext.value).toBe(false);
    vi.mocked(remote.getNextTrack).mockReturnValue(toTrack('b'));
    setPlayerRemote({ ...remote });
    expect(hasNext.value).toBe(true);
  });

  it('gives the controls back after leaving', () => {
    setPlayerRemote(null);
    usePlayer().addToQueue(toTrack('d'));
    expect(remote.add).not.toHaveBeenCalled();
    expect(usePlayerStore().queue.at(-1)?.videoId).toBe('d');
  });
});
