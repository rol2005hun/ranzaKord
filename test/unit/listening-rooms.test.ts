import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  addRoomTrack,
  controlRoomPlayback,
  createRoom,
  joinRoom,
  leaveCurrentRoom,
  leaveRoom,
  previewRoom,
  reactInRoom,
  RECONNECT_GRACE_MS,
  removeRoomTrack,
  subscribeToRoom,
  updateRoomSettings
} from '../../server/utils/listeningRooms';
import {
  parsePlaybackAction,
  parseReaction,
  parseRoomSettings,
  parseRoomTrack
} from '../../server/utils/roomInput';

import type { RoomMode, RoomState, RoomTrack, RoomUser } from '#shared/types/room.types';

const [host, guest, third] = ['host', 'guest', 'third'].map((sub) => ({
  sub,
  name: sub,
  picture: ''
})) as [RoomUser, RoomUser, RoomUser];

const toTrack = (videoId: string): RoomTrack => ({
  videoId,
  title: videoId,
  artist: 'Artist',
  thumbnailUrl: '',
  durationSeconds: 200
});

function openRoom(guests: RoomUser[] = [], mode: RoomMode = 'host', maxMembers = 10): RoomState {
  const { code } = createRoom(host, { mode, maxMembers });
  let state = joinRoom(code, host);
  for (const user of guests) state = joinRoom(code, user);
  return state;
}

describe('listening rooms', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    [host, guest, third].forEach(({ sub }) => leaveCurrentRoom(sub));
    vi.useRealTimers();
  });

  it('lets people join with the code until the room is full', () => {
    const { code } = openRoom([guest], 'host', 2);
    expect(code).toMatch(/^[2-9A-Z]{6}$/);
    expect(previewRoom(code)).toMatchObject({ hostName: 'host', isFull: true });
    expect(() => joinRoom(code, third)).toThrow('full');
    expect(joinRoom(code, guest).members).toHaveLength(2);

    updateRoomSettings(code, 'host', { maxMembers: 3 });
    expect(joinRoom(code, third).members).toHaveLength(3);
    expect(() => updateRoomSettings(code, 'host', { maxMembers: 2 })).toThrow('invalidInput');
  });

  it('gives the room to the longest staying member when the host leaves', () => {
    const { code } = openRoom([guest, third]);
    leaveRoom(code, 'host');
    expect(joinRoom(code, guest)).toMatchObject({ hostSub: 'guest' });
  });

  it('closes when the host leaves only one person behind', () => {
    const { code } = openRoom([guest]);
    const listener = vi.fn();
    subscribeToRoom(code, 'guest', listener);
    leaveRoom(code, 'host');
    expect(listener).toHaveBeenLastCalledWith({ type: 'closed' });
    expect(() => previewRoom(code)).toThrow('notFound');
  });

  it('keeps the host in the room when the last guest leaves', () => {
    const { code } = openRoom([guest]);
    leaveRoom(code, 'guest');
    expect(previewRoom(code).memberNames).toEqual(['host']);
  });

  it('moves a person who opens another room', () => {
    const { code } = openRoom([guest, third]);
    createRoom(guest, { mode: 'host', maxMembers: 5 });
    expect(previewRoom(code).memberNames).toEqual(['host', 'third']);
  });

  it('lets only the host control in host mode and everyone in shared mode', () => {
    const { code } = openRoom([guest]);
    addRoomTrack(code, 'guest', toTrack('a'));
    expect(() => controlRoomPlayback(code, 'guest', { type: 'pause' })).toThrow('notAllowed');
    expect(() => updateRoomSettings(code, 'guest', { mode: 'everyone' })).toThrow('notAllowed');

    updateRoomSettings(code, 'host', { mode: 'everyone' });
    expect(controlRoomPlayback(code, 'guest', { type: 'pause' }).playback.isPlaying).toBe(false);
    expect(() => controlRoomPlayback(code, 'third', { type: 'play' })).toThrow('notMember');
  });

  it('keeps the position while playing, pausing and seeking', () => {
    const { code } = openRoom();
    addRoomTrack(code, 'host', toTrack('a'));
    vi.advanceTimersByTime(12_000);
    expect(controlRoomPlayback(code, 'host', { type: 'pause' }).playback.positionSeconds).toBe(12);
    vi.advanceTimersByTime(5000);
    expect(controlRoomPlayback(code, 'host', { type: 'play' }).playback.positionSeconds).toBe(12);
    const { playback } = controlRoomPlayback(code, 'host', { type: 'seek', positionSeconds: 90 });
    expect(playback).toMatchObject({ positionSeconds: 90, isPlaying: true });
  });

  it('goes to the next track once even when several people ask for it', () => {
    const { code } = openRoom([guest], 'everyone');
    const itemId = addRoomTrack(code, 'host', toTrack('a')).playback.item?.itemId ?? '';
    addRoomTrack(code, 'guest', toTrack('b'));
    addRoomTrack(code, 'guest', toTrack('c'));

    controlRoomPlayback(code, 'host', { type: 'next', itemId });
    const state = controlRoomPlayback(code, 'guest', { type: 'next', itemId });
    expect(state.playback.item?.videoId).toBe('b');
    expect(state.queue.map(({ videoId }) => videoId)).toEqual(['c']);
  });

  it('plays a whole playlist after the tracks that people picked', () => {
    const { code } = openRoom([guest]);
    const load = (videoId: string, upcoming: string[]) =>
      controlRoomPlayback(code, 'host', {
        type: 'load',
        track: toTrack(videoId),
        upcoming: upcoming.map(toTrack),
        positionSeconds: 0,
        isPlaying: true
      }).queue.map((item) => item.videoId);

    expect(load('a', ['b', 'c'])).toEqual(['b', 'c']);
    addRoomTrack(code, 'guest', toTrack('picked'));
    expect(load('x', ['y'])).toEqual(['picked', 'y']);
  });

  it('takes over a paused track at the same position', () => {
    const { code } = openRoom();
    const { playback } = controlRoomPlayback(code, 'host', {
      type: 'load',
      track: toTrack('a'),
      upcoming: [],
      positionSeconds: 42,
      isPlaying: false
    });
    expect(playback).toMatchObject({ positionSeconds: 42, isPlaying: false });
  });

  it('tells members apart from visitors in the preview', () => {
    const { code } = openRoom([guest], 'host', 2);
    expect(previewRoom(code, 'guest')).toMatchObject({ isFull: true, isMember: true });
    expect(previewRoom(code, 'third').isMember).toBe(false);
  });

  it('lets guests remove only their own tracks', () => {
    const { code } = openRoom([guest]);
    addRoomTrack(code, 'host', toTrack('a'));
    addRoomTrack(code, 'host', toTrack('b'));
    const [hosts, own] = addRoomTrack(code, 'guest', toTrack('c')).queue;
    expect(() => removeRoomTrack(code, 'guest', hosts?.itemId ?? '')).toThrow('notAllowed');
    expect(removeRoomTrack(code, 'guest', own?.itemId ?? '').queue).toHaveLength(1);
  });

  it('shows a reaction to everyone, but not a flood of them', () => {
    const { code, revision } = openRoom([guest]);
    const listener = vi.fn();
    subscribeToRoom(code, 'host', listener);
    listener.mockClear();

    reactInRoom(code, 'guest', '🔥');
    reactInRoom(code, 'guest', '🔥');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]?.[0]).toMatchObject({
      type: 'reaction',
      reaction: { sub: 'guest', emoji: '🔥' }
    });

    vi.advanceTimersByTime(200);
    reactInRoom(code, 'guest', '❤️');
    expect(listener).toHaveBeenCalledTimes(2);
    expect(joinRoom(code, guest).revision).toBe(revision + 2);
    expect(() => reactInRoom(code, 'third', '🔥')).toThrow('notMember');
  });

  it('waits for a lost connection before removing the member', () => {
    const { code } = openRoom([guest]);
    const disconnectHost = subscribeToRoom(code, 'host', vi.fn());
    const disconnect = subscribeToRoom(code, 'guest', vi.fn());
    disconnect();
    vi.advanceTimersByTime(RECONNECT_GRACE_MS - 1);
    const reconnected = subscribeToRoom(code, 'guest', vi.fn());
    vi.advanceTimersByTime(RECONNECT_GRACE_MS);
    expect(previewRoom(code).memberNames).toEqual(['host', 'guest']);

    reconnected();
    vi.advanceTimersByTime(RECONNECT_GRACE_MS);
    expect(previewRoom(code).memberNames).toEqual(['host']);
    disconnectHost();
  });
});

describe('room input', () => {
  it('accepts only known modes and room sizes', () => {
    expect(parseRoomSettings({ mode: 'everyone', maxMembers: 4 })).toEqual({
      mode: 'everyone',
      maxMembers: 4
    });
    expect(parseRoomSettings(undefined)).toEqual({});
    expect(parseRoomSettings({ mode: 'king' })).toBeNull();
    expect(parseRoomSettings({ maxMembers: 1 })).toBeNull();
    expect(parseRoomSettings({ maxMembers: 21 })).toBeNull();
  });

  it('cleans up tracks and rejects broken ones', () => {
    const track = { ...toTrack('abc'), thumbnailUrl: 'https://example.com/a.jpg' };
    expect(parseRoomTrack(track)).toMatchObject({ videoId: 'abc', thumbnailUrl: '' });
    expect(parseRoomTrack({ ...track, videoId: '../x' })).toBeNull();
    expect(parseRoomTrack({ ...track, title: ' ' })).toBeNull();
  });

  it('accepts only the offered reactions', () => {
    expect(parseReaction({ emoji: '🎉' })).toBe('🎉');
    expect(parseReaction({ emoji: '<b>' })).toBeNull();
    expect(parseReaction(null)).toBeNull();
  });

  it('checks every playback action', () => {
    expect(parsePlaybackAction({ type: 'seek', positionSeconds: 5 })).toEqual({
      type: 'seek',
      positionSeconds: 5
    });
    expect(parsePlaybackAction({ type: 'seek', positionSeconds: Number.NaN })).toBeNull();
    expect(parsePlaybackAction({ type: 'next' })).toBeNull();
    expect(parsePlaybackAction({ type: 'load', track: {} })).toBeNull();
    expect(parsePlaybackAction({ type: 'explode' })).toBeNull();
  });
});
