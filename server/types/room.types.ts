import type { H3Event } from 'h3';

export type RoomMode = 'leader' | 'commune';

export type RoomErrorKey =
  'notFound' | 'full' | 'notMember' | 'notAllowed' | 'invalidInput' | 'queueFull' | 'tooManyRooms';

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
  track: RoomTrack | null;
}

export type RoomPlaybackAction =
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'seek'; positionSeconds: number }
  | { type: 'next'; itemId: string }
  | { type: 'load'; track: RoomTrack };

export type RoomEvent = { type: 'state'; room: RoomState } | { type: 'closed' };

export type RoomListener = (event: RoomEvent) => void;

export interface RoomRecord extends RoomSettings {
  code: string;
  hostSub: string;
  members: Map<string, RoomUser>;
  listeners: Map<string, Set<RoomListener>>;
  queue: RoomQueueItem[];
  playback: RoomPlayback;
  revision: number;
}

export interface RoomRequest {
  event: H3Event;
  user: RoomUser;
  code: string;
}
