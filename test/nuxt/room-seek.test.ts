import { mockNuxtImport } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getPlayerRemote } from '@/features/player/utils/playerRemote';
import { useRoom } from '@/features/rooms/composables/useRoom';

import type { RoomState } from '#shared/types/room.types';

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  seek: vi.fn(),
  audio: { currentTime: 0, duration: 200, readyState: 4, ended: false, seeking: false }
}));

mockNuxtImport('$fetch', () => mocks.request);
mockNuxtImport('usePlayer', () => () => ({
  audioElement: { value: mocks.audio },
  audioElement1: { value: mocks.audio },
  local: {
    seek: mocks.seek,
    pause: vi.fn(),
    resume: vi.fn(),
    playTrack: vi.fn(),
    setRateCorrection: vi.fn()
  }
}));

const track = {
  videoId: 'v1',
  title: 'Song',
  artist: 'Artist',
  thumbnailUrl: '',
  durationSeconds: 200
};

function getState(revision: number, positionSeconds: number): RoomState {
  return {
    code: 'KQ7M2P',
    mode: 'host',
    maxMembers: 10,
    hostSub: 'me',
    members: [{ sub: 'me', name: 'Me', picture: '', isConnected: true }],
    queue: [],
    playback: {
      item: { ...track, itemId: 'i1', addedBy: 'me', isUpcoming: false },
      isPlaying: true,
      positionSeconds,
      updatedAt: Date.now()
    },
    revision,
    serverTime: Date.now()
  };
}

const getPosition = (): number | undefined => useRoomStore().room?.playback.positionSeconds;

describe('seeking in a room', () => {
  let answers: Array<(state: RoomState | Error) => void>;

  beforeEach(async () => {
    answers = [];
    mocks.seek.mockClear();
    mocks.audio.currentTime = 10;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {}))
    );
    mocks.request.mockImplementation((url: string) => {
      if (url.endsWith('/join')) return Promise.resolve(getState(1, 10));
      if (url.endsWith('/health')) {
        return Promise.resolve({ timestamp: new Date().toISOString() });
      }
      if (!url.endsWith('/playback')) return Promise.resolve({});
      return new Promise((resolve, reject) => {
        answers.push((answer) => (answer instanceof Error ? reject(answer) : resolve(answer)));
      });
    });
    useAuthStore().setUser({ sub: 'me', name: 'Me', email: '', hasAccess: true });
    const player = usePlayerStore();
    player.setTrack(track);
    player.isPlaying = true;
    player.isLoading = false;
    await useRoom().joinRoom('KQ7M2P');
  });

  afterEach(async () => {
    await useRoom().leave();
    vi.unstubAllGlobals();
  });

  it('moves at once instead of waiting for the server', () => {
    getPlayerRemote()?.seek(120);
    expect(mocks.seek).toHaveBeenCalledTimes(1);
    expect(mocks.seek.mock.calls[0]?.[0]).toBeCloseTo(120, 0);
    expect(getPosition()).toBe(120);
  });

  it('is not pulled back by the answer to an earlier seek', async () => {
    getPlayerRemote()?.seek(60);
    getPlayerRemote()?.seek(150);
    mocks.seek.mockClear();
    answers[0]?.(getState(2, 60));
    await flushPromises();
    expect(getPosition()).toBe(150);
    answers[1]?.(getState(3, 150));
    await flushPromises();
    expect(getPosition()).toBe(150);
    expect(mocks.seek).not.toHaveBeenCalled();
  });

  it('returns to the real position when the server refuses', async () => {
    getPlayerRemote()?.seek(120);
    answers[0]?.(new Error('offline'));
    await flushPromises();
    expect(getPosition()).toBe(10);
    expect(mocks.seek.mock.lastCall?.[0]).toBeCloseTo(10, 0);
  });
});
