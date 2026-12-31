import { ROOM_REACTIONS } from '../../shared/utils/roomReactions';

import { isAllowedImageUrl } from './imageHosts';

import type {
  RoomEmoji,
  RoomMode,
  RoomPlaybackAction,
  RoomSettings,
  RoomTrack
} from '#shared/types/room.types';

const TRACK_ID = /^[\w-]{1,64}$/;
const MAX_TEXT_LENGTH = 300;
const MAX_URL_LENGTH = 2000;
const MAX_SECONDS = 24 * 60 * 60;
const MIN_MEMBERS = 2;
const MAX_MEMBERS = 20;
const MAX_UPCOMING = 100;
const MODES: readonly RoomMode[] = ['host', 'everyone'];

export const DEFAULT_ROOM_SETTINGS: RoomSettings = { mode: 'host', maxMembers: 10 };

function toRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function toText(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, MAX_TEXT_LENGTH) : '';
}

function isSeconds(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= MAX_SECONDS;
}

export function normalizeRoomCode(value: string | undefined): string {
  return (value ?? '').trim().toUpperCase();
}

export function parseRoomSettings(body: unknown): Partial<RoomSettings> | null {
  const { mode, maxMembers } = toRecord(body);
  const settings: Partial<RoomSettings> = {};

  if (mode !== undefined) {
    const knownMode = MODES.find((option) => option === mode);
    if (!knownMode) return null;
    settings.mode = knownMode;
  }
  if (maxMembers !== undefined) {
    const isValid =
      typeof maxMembers === 'number' &&
      Number.isInteger(maxMembers) &&
      maxMembers >= MIN_MEMBERS &&
      maxMembers <= MAX_MEMBERS;
    if (!isValid) return null;
    settings.maxMembers = maxMembers;
  }
  return settings;
}

export function parseRoomTrack(body: unknown): RoomTrack | null {
  const { videoId, title, artist, thumbnailUrl, durationSeconds } = toRecord(body);
  if (typeof videoId !== 'string' || !TRACK_ID.test(videoId) || !toText(title)) return null;

  const hasImage =
    typeof thumbnailUrl === 'string' &&
    thumbnailUrl.length <= MAX_URL_LENGTH &&
    isAllowedImageUrl(thumbnailUrl);
  return {
    videoId,
    title: toText(title),
    artist: toText(artist),
    thumbnailUrl: hasImage ? thumbnailUrl : '',
    durationSeconds: isSeconds(durationSeconds) ? durationSeconds : 0
  };
}

export function parseReaction(body: unknown): RoomEmoji | null {
  const { emoji } = toRecord(body);
  return ROOM_REACTIONS.find((option) => option === emoji) ?? null;
}

export function parsePlaybackAction(body: unknown): RoomPlaybackAction | null {
  const { type, positionSeconds, itemId, track, upcoming, isPlaying } = toRecord(body);

  switch (type) {
    case 'play':
    case 'pause':
      return { type };
    case 'seek':
      return isSeconds(positionSeconds) ? { type, positionSeconds } : null;
    case 'next':
      return typeof itemId === 'string' ? { type, itemId } : null;
    case 'load': {
      const parsedTrack = parseRoomTrack(track);
      const tracks = Array.isArray(upcoming) ? upcoming.slice(0, MAX_UPCOMING) : [];
      return (
        parsedTrack && {
          type,
          track: parsedTrack,
          positionSeconds: isSeconds(positionSeconds) ? positionSeconds : 0,
          isPlaying: isPlaying !== false,
          upcoming: tracks.flatMap((item) => parseRoomTrack(item) ?? [])
        }
      );
    }
    default:
      return null;
  }
}
