import type { H3Event } from 'h3';

import type {
  RoomEvent,
  RoomPlayback,
  RoomQueueItem,
  RoomSettings,
  RoomUser
} from '#shared/types/room.types';

export type RoomErrorKey =
  'notFound' | 'full' | 'notMember' | 'notAllowed' | 'invalidInput' | 'queueFull' | 'tooManyRooms';

export type RoomListener = (event: RoomEvent) => void;

export interface RoomRecord extends RoomSettings {
  code: string;
  hostSub: string;
  members: Map<string, RoomUser>;
  listeners: Map<string, Set<RoomListener>>;
  reactedAt: Map<string, number>;
  queue: RoomQueueItem[];
  playback: RoomPlayback;
  revision: number;
}

export interface RoomRequest {
  event: H3Event;
  user: RoomUser;
  code: string;
}
