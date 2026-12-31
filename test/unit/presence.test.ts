import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createRoom, leaveCurrentRoom } from '../../server/utils/listeningRooms';
import {
  getInvites,
  parsePresence,
  reportPresence,
  sendInvite,
  sortFriends,
  toFriend
} from '../../server/utils/presence';

const track = {
  videoId: 'v1',
  title: 'Song',
  artist: 'Artist',
  thumbnailUrl: '',
  durationSeconds: 200
};
const host = { sub: 'host', name: 'Host', picture: '' };
const friend = { sub: 'friend', name: 'Friend' };

describe('presence', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    reportPresence('friend', { track: null, isPlaying: false });
    leaveCurrentRoom('host');
    vi.useRealTimers();
  });

  it('shows a song as live until the reports stop', () => {
    reportPresence('friend', { track, isPlaying: true });
    expect(toFriend(friend).activity).toMatchObject({ isPlaying: true, track });
    vi.advanceTimersByTime(61_000);
    expect(toFriend(friend).activity).toMatchObject({ isPlaying: false, track });
  });

  it('falls back to the last saved song', () => {
    const updatedAt = new Date('2026-12-30T10:00:00Z');
    expect(toFriend({ ...friend, lastPlayback: { ...track, updatedAt } }).activity).toEqual({
      track,
      isPlaying: false,
      updatedAt: updatedAt.getTime()
    });
    expect(toFriend(friend).activity).toBeNull();
  });

  it('hides the song and the room when sharing is off', () => {
    createRoom(host, { mode: 'host', maxMembers: 5 });
    reportPresence('host', { track, isPlaying: true });
    expect(toFriend(host).room?.code).toMatch(/^[2-9A-Z]{6}$/);
    expect(toFriend({ ...host, shareActivity: false })).toMatchObject({
      activity: null,
      room: null
    });
    reportPresence('host', { track: null, isPlaying: false });
  });

  it('puts those who are listening first', () => {
    reportPresence('friend', { track, isPlaying: true });
    const quiet = toFriend({ sub: 'quiet', name: 'Adam' });
    expect(sortFriends([quiet, toFriend(friend)]).map(({ sub }) => sub)).toEqual([
      'friend',
      'quiet'
    ]);
  });

  it('delivers one invitation per sender until it expires or the room closes', () => {
    expect(sendInvite(host, 'friend')).toBe(false);
    createRoom(host, { mode: 'host', maxMembers: 5 });
    expect(sendInvite(host, 'friend')).toBe(true);
    const [first] = getInvites('friend');
    expect(first).toMatchObject({ from: host });
    sendInvite(host, 'friend');
    expect(getInvites('friend')).toEqual([first]);

    vi.advanceTimersByTime(11_000);
    sendInvite(host, 'friend');
    expect(getInvites('friend')).toHaveLength(1);
    expect(getInvites('friend')[0]?.id).not.toBe(first?.id);

    leaveCurrentRoom('host');
    expect(getInvites('friend')).toEqual([]);
  });

  it('accepts only valid reports', () => {
    expect(parsePresence({ track: null })).toEqual({ track: null, isPlaying: false });
    expect(parsePresence({ track, isPlaying: true })).toEqual({ track, isPlaying: true });
    expect(parsePresence({ track: { videoId: '../x' } })).toBeNull();
    expect(parsePresence(undefined)).toBeNull();
  });
});
