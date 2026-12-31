import { randomInt, randomUUID } from 'node:crypto';

import type { FriendRoom } from '#shared/types/friends.types';
import type { RoomErrorKey, RoomListener, RoomRecord } from '../types/room.types';
import type {
  RoomEmoji,
  RoomEvent,
  RoomPlaybackAction,
  RoomPreview,
  RoomQueueItem,
  RoomSettings,
  RoomState,
  RoomTrack,
  RoomUser
} from '#shared/types/room.types';

const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_LENGTH = 6;
const MAX_ROOMS = 500;
const MAX_QUEUE_LENGTH = 100;
const MIN_MEMBERS_WITHOUT_HOST = 2;
const REACTION_COOLDOWN_MS = 150;

export const RECONNECT_GRACE_MS = 60_000;

const rooms = new Map<string, RoomRecord>();
const codeBySub = new Map<string, string>();
const leaveTimers = new Map<string, NodeJS.Timeout>();

const ERROR_STATUS: Record<RoomErrorKey, number> = {
  notFound: 404,
  full: 409,
  notMember: 403,
  notAllowed: 403,
  invalidInput: 400,
  queueFull: 409,
  tooManyRooms: 503
};

export class RoomError extends Error {
  readonly key: RoomErrorKey;
  readonly statusCode: number;

  constructor(key: RoomErrorKey) {
    super(key);
    this.key = key;
    this.statusCode = ERROR_STATUS[key];
  }
}

function createCode(): string {
  const code = Array.from(
    { length: CODE_LENGTH },
    () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
  ).join('');
  return rooms.has(code) ? createCode() : code;
}

function getRoom(code: string): RoomRecord {
  const room = rooms.get(code);
  if (!room) throw new RoomError('notFound');
  return room;
}

function getJoinedRoom(code: string, sub: string): RoomRecord {
  const room = getRoom(code);
  if (!room.members.has(sub)) throw new RoomError('notMember');
  return room;
}

function canControl(room: RoomRecord, sub: string): boolean {
  return room.mode === 'everyone' || room.hostSub === sub;
}

function getPosition({ playback }: RoomRecord): number {
  if (!playback.isPlaying) return playback.positionSeconds;
  const position = playback.positionSeconds + (Date.now() - playback.updatedAt) / 1000;
  const duration = playback.item?.durationSeconds ?? 0;
  return duration > 0 ? Math.min(position, duration) : position;
}

function setPlayback(room: RoomRecord, positionSeconds: number, isPlaying: boolean): void {
  room.playback = { ...room.playback, positionSeconds, isPlaying, updatedAt: Date.now() };
}

function playItem(room: RoomRecord, item: RoomQueueItem | null): void {
  room.playback = {
    item,
    isPlaying: item !== null,
    positionSeconds: 0,
    updatedAt: Date.now()
  };
}

function toQueueItem(track: RoomTrack, addedBy: string, isUpcoming = false): RoomQueueItem {
  return { ...track, addedBy, isUpcoming, itemId: randomUUID() };
}

function setQueue(room: RoomRecord, picked: RoomQueueItem[], upcoming: RoomQueueItem[]): void {
  room.queue = [...picked, ...upcoming].slice(0, MAX_QUEUE_LENGTH);
}

function getPickedItems({ queue }: RoomRecord): RoomQueueItem[] {
  return queue.filter(({ isUpcoming }) => !isUpcoming);
}

function toState(room: RoomRecord): RoomState {
  return {
    code: room.code,
    mode: room.mode,
    maxMembers: room.maxMembers,
    hostSub: room.hostSub,
    members: [...room.members.values()].map((member) => ({
      ...member,
      isConnected: room.listeners.has(member.sub)
    })),
    queue: room.queue,
    playback: room.playback,
    revision: room.revision,
    serverTime: Date.now()
  };
}

function emit(room: RoomRecord, event: RoomEvent): void {
  for (const listeners of [...room.listeners.values()]) {
    for (const listener of [...listeners]) listener(event);
  }
}

function publish(room: RoomRecord): RoomState {
  room.revision++;
  const state = toState(room);
  emit(room, { type: 'state', room: state });
  return state;
}

function cancelLeave(sub: string): void {
  clearTimeout(leaveTimers.get(sub));
  leaveTimers.delete(sub);
}

function scheduleLeave(sub: string): void {
  cancelLeave(sub);
  const timer = setTimeout(() => leaveCurrentRoom(sub), RECONNECT_GRACE_MS);
  timer.unref?.();
  leaveTimers.set(sub, timer);
}

function closeRoom(room: RoomRecord): void {
  rooms.delete(room.code);
  for (const sub of room.members.keys()) {
    cancelLeave(sub);
    codeBySub.delete(sub);
  }
  emit(room, { type: 'closed' });
  room.listeners.clear();
}

function addMember(room: RoomRecord, user: RoomUser): void {
  room.members.set(user.sub, user);
  codeBySub.set(user.sub, room.code);
  if (!room.listeners.has(user.sub)) scheduleLeave(user.sub);
}

export function leaveCurrentRoom(sub: string): void {
  cancelLeave(sub);
  const room = rooms.get(codeBySub.get(sub) ?? '');
  codeBySub.delete(sub);
  if (!room) return;

  const ownListeners = room.listeners.get(sub);
  room.members.delete(sub);
  room.listeners.delete(sub);
  room.reactedAt.delete(sub);
  ownListeners?.forEach((listener) => listener({ type: 'closed' }));

  if (room.hostSub === sub) {
    const nextHost = room.members.keys().next().value;
    if (nextHost === undefined || room.members.size < MIN_MEMBERS_WITHOUT_HOST) {
      closeRoom(room);
      return;
    }
    room.hostSub = nextHost;
  }
  publish(room);
}

export function createRoom(host: RoomUser, settings: RoomSettings): RoomState {
  leaveCurrentRoom(host.sub);
  if (rooms.size >= MAX_ROOMS) throw new RoomError('tooManyRooms');

  const room: RoomRecord = {
    ...settings,
    code: createCode(),
    hostSub: host.sub,
    members: new Map(),
    listeners: new Map(),
    reactedAt: new Map(),
    queue: [],
    playback: { item: null, isPlaying: false, positionSeconds: 0, updatedAt: Date.now() },
    revision: 0
  };
  rooms.set(room.code, room);
  addMember(room, host);
  return publish(room);
}

export function joinRoom(code: string, user: RoomUser): RoomState {
  const room = getRoom(code);
  if (!room.members.has(user.sub)) {
    if (room.members.size >= room.maxMembers) throw new RoomError('full');
    leaveCurrentRoom(user.sub);
  }
  addMember(room, user);
  return publish(room);
}

export function leaveRoom(code: string, sub: string): void {
  getJoinedRoom(code, sub);
  leaveCurrentRoom(sub);
}

export function previewRoom(code: string, sub?: string): RoomPreview {
  const room = getRoom(code);
  return {
    code: room.code,
    hostName: room.members.get(room.hostSub)?.name ?? '',
    memberNames: [...room.members.values()].map(({ name }) => name),
    maxMembers: room.maxMembers,
    isFull: room.members.size >= room.maxMembers,
    isMember: sub !== undefined && room.members.has(sub),
    track: room.playback.item
  };
}

export function getRoomForFriends(sub: string): FriendRoom | null {
  const room = rooms.get(codeBySub.get(sub) ?? '');
  return room ? { code: room.code, isFull: room.members.size >= room.maxMembers } : null;
}

export function updateRoomSettings(
  code: string,
  sub: string,
  settings: Partial<RoomSettings>
): RoomState {
  const room = getJoinedRoom(code, sub);
  if (room.hostSub !== sub) throw new RoomError('notAllowed');
  if (settings.maxMembers !== undefined && settings.maxMembers < room.members.size) {
    throw new RoomError('invalidInput');
  }
  Object.assign(room, settings);
  return publish(room);
}

export function controlRoomPlayback(
  code: string,
  sub: string,
  action: RoomPlaybackAction
): RoomState {
  const room = getJoinedRoom(code, sub);
  if (!canControl(room, sub)) throw new RoomError('notAllowed');

  switch (action.type) {
    case 'load':
      playItem(room, toQueueItem(action.track, sub));
      setPlayback(room, action.positionSeconds, action.isPlaying);
      setQueue(
        room,
        getPickedItems(room),
        action.upcoming.map((track) => toQueueItem(track, sub, true))
      );
      break;
    case 'next':
      if (room.playback.item?.itemId !== action.itemId) return toState(room);
      playItem(room, room.queue[0] ?? null);
      room.queue = room.queue.slice(1);
      break;
    case 'seek':
      setPlayback(room, action.positionSeconds, room.playback.isPlaying);
      break;
    case 'play':
    case 'pause':
      if (!room.playback.item) throw new RoomError('invalidInput');
      setPlayback(room, getPosition(room), action.type === 'play');
      break;
  }
  return publish(room);
}

export function addRoomTrack(code: string, sub: string, track: RoomTrack): RoomState {
  const room = getJoinedRoom(code, sub);
  const item = toQueueItem(track, sub);
  if (!room.playback.item) {
    playItem(room, item);
  } else {
    const picked = getPickedItems(room);
    if (picked.length >= MAX_QUEUE_LENGTH) throw new RoomError('queueFull');
    setQueue(
      room,
      [...picked, item],
      room.queue.filter(({ isUpcoming }) => isUpcoming)
    );
  }
  return publish(room);
}

export function removeRoomTrack(code: string, sub: string, itemId: string): RoomState {
  const room = getJoinedRoom(code, sub);
  const item = room.queue.find((queued) => queued.itemId === itemId);
  if (!item) return toState(room);
  if (item.addedBy !== sub && !canControl(room, sub)) throw new RoomError('notAllowed');
  room.queue = room.queue.filter((queued) => queued !== item);
  return publish(room);
}

export function reactInRoom(code: string, sub: string, emoji: RoomEmoji): void {
  const room = getJoinedRoom(code, sub);
  const now = Date.now();
  if (now - (room.reactedAt.get(sub) ?? 0) < REACTION_COOLDOWN_MS) return;
  room.reactedAt.set(sub, now);
  emit(room, { type: 'reaction', reaction: { id: randomUUID(), sub, emoji } });
}

export function subscribeToRoom(code: string, sub: string, listener: RoomListener): () => void {
  const room = getJoinedRoom(code, sub);
  cancelLeave(sub);
  const listeners = room.listeners.get(sub) ?? new Set<RoomListener>();
  room.listeners.set(sub, listeners.add(listener));
  publish(room);

  return () => {
    listeners.delete(listener);
    if (listeners.size > 0 || room.listeners.get(sub) !== listeners) return;
    room.listeners.delete(sub);
    scheduleLeave(sub);
    publish(room);
  };
}
