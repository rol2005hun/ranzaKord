import { randomUUID } from 'node:crypto';

import { resolveUserRank } from '../../shared/utils/rank';

import { getRoomForFriends } from './listeningRooms';
import { parseRoomTrack } from './roomInput';

import type { FriendSource, PresenceRecord, StoredInvite } from '../types/presence.types';
import type {
  Friend,
  FriendActivity,
  FriendInvite,
  PresenceReport
} from '#shared/types/friends.types';
import type { RoomUser } from '#shared/types/room.types';

const PLAYING_TTL_MS = 60_000;
const INVITE_TTL_MS = 2 * 60_000;
const INVITE_COOLDOWN_MS = 10_000;
const MAX_INVITES = 5;
const MAX_RECORDS = 5000;

const presence = new Map<string, PresenceRecord>();
const invites = new Map<string, StoredInvite[]>();

export function parsePresence(body: unknown): PresenceReport | null {
  if (typeof body !== 'object' || body === null) return null;
  const { track, isPlaying } = body as Record<string, unknown>;
  if (track === null) return { track: null, isPlaying: false };
  const parsedTrack = parseRoomTrack(track);
  return parsedTrack && { track: parsedTrack, isPlaying: isPlaying === true };
}

export function reportPresence(sub: string, { track, isPlaying }: PresenceReport): void {
  presence.delete(sub);
  if (!track) return;
  if (presence.size >= MAX_RECORDS) presence.delete(presence.keys().next().value ?? '');
  presence.set(sub, { track, isPlaying, updatedAt: Date.now() });
}

function getActivity({ sub, lastPlayback }: FriendSource): FriendActivity | null {
  const live = presence.get(sub);
  if (live) {
    return { ...live, isPlaying: live.isPlaying && Date.now() - live.updatedAt < PLAYING_TTL_MS };
  }
  const track = parseRoomTrack(lastPlayback);
  if (!track || !lastPlayback?.updatedAt) return null;
  return { track, isPlaying: false, updatedAt: new Date(lastPlayback.updatedAt).getTime() };
}

export function toFriend(source: FriendSource): Friend {
  const isShared = source.shareActivity !== false;
  return {
    sub: source.sub,
    name: source.name,
    picture: source.picture ?? '',
    rank: resolveUserRank(source.roles),
    activity: isShared ? getActivity(source) : null,
    room: isShared ? getRoomForFriends(source.sub) : null
  };
}

export function sortFriends(friends: Friend[]): Friend[] {
  const getOrder = ({ activity, room }: Friend): number =>
    (activity?.isPlaying ? 2 : 0) + (room ? 1 : 0);
  return [...friends].sort(
    (a, b) =>
      getOrder(b) - getOrder(a) ||
      (b.activity?.updatedAt ?? 0) - (a.activity?.updatedAt ?? 0) ||
      a.name.localeCompare(b.name)
  );
}

function getFreshInvites(sub: string): StoredInvite[] {
  const fresh = (invites.get(sub) ?? []).filter(
    ({ createdAt, from, code }) =>
      Date.now() - createdAt < INVITE_TTL_MS && getRoomForFriends(from.sub)?.code === code
  );
  if (fresh.length > 0) invites.set(sub, fresh);
  else invites.delete(sub);
  return fresh;
}

export function sendInvite(from: RoomUser, targetSub: string): boolean {
  const code = getRoomForFriends(from.sub)?.code;
  if (!code) return false;
  const current = getFreshInvites(targetSub);
  const previous = current.find((invite) => invite.from.sub === from.sub);
  if (previous && Date.now() - previous.createdAt < INVITE_COOLDOWN_MS) return true;
  const invite: StoredInvite = { id: randomUUID(), code, from, createdAt: Date.now() };
  invites.set(
    targetSub,
    [...current.filter((item) => item !== previous), invite].slice(-MAX_INVITES)
  );
  return true;
}

export function getInvites(sub: string): FriendInvite[] {
  return getFreshInvites(sub).map(({ id, code, from }) => ({ id, code, from }));
}
