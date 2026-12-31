import type { ROOM_REACTIONS } from '../utils/roomReactions';

export type RoomMode = 'host' | 'everyone';

export type RoomEmoji = (typeof ROOM_REACTIONS)[number];

export interface RoomReaction {
  id: string;
  sub: string;
  emoji: RoomEmoji;
}

export interface RoomUser {
  sub: string;
  name: string;
  picture: string;
}

export interface RoomMember extends RoomUser {
  isConnected: boolean;
}

export interface RoomTrack {
  videoId: string;
  title: string;
  artist: string;
  thumbnailUrl: string;
  durationSeconds: number;
}

export interface RoomQueueItem extends RoomTrack {
  itemId: string;
  addedBy: string;
  isUpcoming: boolean;
}

export interface RoomPlayback {
  item: RoomQueueItem | null;
  isPlaying: boolean;
  positionSeconds: number;
  updatedAt: number;
}

export interface RoomSettings {
  mode: RoomMode;
  maxMembers: number;
}

export interface RoomState extends RoomSettings {
  code: string;
  hostSub: string;
  members: RoomMember[];
  queue: RoomQueueItem[];
  playback: RoomPlayback;
  revision: number;
  serverTime: number;
}

export interface RoomPreview {
  code: string;
  hostName: string;
  memberNames: string[];
  maxMembers: number;
  isFull: boolean;
  isMember: boolean;
  track: RoomTrack | null;
}

export type RoomPlaybackAction =
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'seek'; positionSeconds: number }
  | { type: 'next'; itemId: string }
  | {
      type: 'load';
      track: RoomTrack;
      upcoming: RoomTrack[];
      positionSeconds: number;
      isPlaying: boolean;
    };

export type RoomEvent =
  | { type: 'state'; room: RoomState }
  | { type: 'reaction'; reaction: RoomReaction }
  | { type: 'closed' };
