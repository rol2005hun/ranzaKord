import type { ClockSample, SyncAction } from '../types/rooms.types';
import type { RoomPlayback } from '#shared/types/room.types';

const IGNORED_DRIFT_SECONDS = 0.04;
const MAX_SOFT_DRIFT_SECONDS = 0.6;
const CORRECTION_SECONDS = 5;
const MAX_RATE_CHANGE = 0.04;

export function getClockOffset(samples: ClockSample[]): number {
  const [best] = [...samples].sort((a, b) => a.roundTripMs - b.roundTripMs);
  return best?.offsetMs ?? 0;
}

export function getExpectedPosition(playback: RoomPlayback, serverNow: number): number {
  if (!playback.isPlaying) return playback.positionSeconds;
  return playback.positionSeconds + Math.max(0, serverNow - playback.updatedAt) / 1000;
}

export function getSyncAction(actualSeconds: number, expectedSeconds: number): SyncAction {
  const drift = actualSeconds - expectedSeconds;
  if (Math.abs(drift) > MAX_SOFT_DRIFT_SECONDS) return { type: 'seek' };
  if (Math.abs(drift) < IGNORED_DRIFT_SECONDS) return { type: 'rate', rate: 1 };
  const change = Math.min(MAX_RATE_CHANGE, Math.abs(drift) / CORRECTION_SECONDS);
  return { type: 'rate', rate: drift > 0 ? 1 - change : 1 + change };
}
