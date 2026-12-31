import type { RoomReaction } from '#shared/types/room.types';

export interface ShownReaction extends RoomReaction {
  offset: number;
}

export interface PendingSeek {
  itemId: string;
  positionSeconds: number;
  updatedAt: number;
}

export type RoomConnection = 'idle' | 'connecting' | 'connected' | 'reconnecting';

export type SyncAction = { type: 'rate'; rate: number } | { type: 'seek' };

export interface ClockSample {
  offsetMs: number;
  roundTripMs: number;
}

export interface HealthResponse {
  timestamp: string;
}

export interface RoomStreamHandlers {
  onEvent: (data: string) => void;
  onActivity: () => void;
}

export interface RoomSession {
  code: string;
  controller: AbortController;
}

export type StreamResult = 'interrupted' | 'removed' | 'rejoined' | 'closed';

export interface RoomFetchError {
  status?: number;
  data?: { data?: { key?: string } };
}
