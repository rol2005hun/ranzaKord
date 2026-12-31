import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useFriendsStore } from '@/features/friends/stores/useFriendsStore';
import { formatActivityTime } from '@/features/friends/utils/activityTime';
import { wrapText } from '@/features/player/utils/lyricsCard';

import type { Friend } from '#shared/types/friends.types';

import FriendActivityCard from '@/features/friends/components/FriendActivityCard.vue';

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  joinRoom: vi.fn(),
  openRoom: vi.fn(),
  playQueue: vi.fn()
}));

mockNuxtImport('$fetch', () => mocks.request);
mockNuxtImport('useRoom', () => () => ({
  joinRoom: mocks.joinRoom,
  openRoom: mocks.openRoom,
  getErrorText: () => 'error'
}));
mockNuxtImport('usePlayer', () => () => ({ playQueue: mocks.playQueue }));

const track = {
  videoId: 'v1',
  title: 'Song',
  artist: 'Artist',
  thumbnailUrl: '',
  durationSeconds: 200
};
const friend: Friend = {
  sub: 'f1',
  name: 'Anna',
  picture: '',
  activity: { track, isPlaying: true, updatedAt: Date.now() },
  room: null
};

describe('friend activity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.request.mockResolvedValue({ success: true });
    useRoomStore().clear();
  });

  it('plays the same song', async () => {
    const wrapper = await mountSuspended(FriendActivityCard, { props: { friend } });
    await wrapper.find('.friend-activity__track').trigger('click');
    expect(mocks.playQueue).toHaveBeenCalledWith([track], 0);
  });

  it('opens a room and sends an invitation', async () => {
    const wrapper = await mountSuspended(FriendActivityCard, { props: { friend } });
    await wrapper.find('.friend-activity__together').trigger('click');
    await vi.waitFor(() =>
      expect(mocks.request).toHaveBeenCalledWith(
        expect.stringContaining('/api/friends/invite'),
        expect.objectContaining({ body: { sub: 'f1' } })
      )
    );
    expect(mocks.openRoom).toHaveBeenCalledTimes(1);
    expect(mocks.joinRoom).not.toHaveBeenCalled();
  });

  it('joins the room of a friend who is already in one', async () => {
    const inRoom: Friend = { ...friend, room: { code: 'KQ7M2P', isFull: false } };
    const wrapper = await mountSuspended(FriendActivityCard, { props: { friend: inRoom } });
    await wrapper.find('.friend-activity__together').trigger('click');
    await vi.waitFor(() => expect(mocks.joinRoom).toHaveBeenCalledWith('KQ7M2P'));
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it('shows an invitation only until it is answered', () => {
    const store = useFriendsStore();
    const invite = { id: 'i1', code: 'KQ7M2P', from: { sub: 'f1', name: 'Anna', picture: '' } };
    store.receiveInvites([invite]);
    expect(store.invite?.id).toBe('i1');
    store.dismissInvite('i1');
    store.receiveInvites([invite]);
    expect(store.invite).toBeNull();
  });

  it('tells when the last song was played', () => {
    const now = Date.parse('2026-12-31T12:00:00Z');
    expect(formatActivityTime(now - 5 * 60_000, 'en', now)).toBe('5 minutes ago');
    expect(formatActivityTime(now - 3 * 3_600_000, 'en', now)).toBe('3 hours ago');
    expect(formatActivityTime(now - 24 * 3_600_000, 'hu', now)).toBe('tegnap');
  });
});

describe('lyrics image', () => {
  it('breaks long lines between words', () => {
    const fits = (text: string): boolean => text.length <= 10;
    expect(wrapText('még egy kör és hazaérsz', fits)).toEqual(['még egy', 'kör és', 'hazaérsz']);
    expect(wrapText('hosszúegyszó', fits)).toEqual(['hosszúegyszó']);
    expect(wrapText('  ', fits)).toEqual([]);
  });
});
