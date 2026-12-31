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

export interface RoomFetchError {
  data?: { data?: { key?: string } };
}
