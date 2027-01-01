import type { SharedTrackFeatures } from '#shared/types/djFeatures.types';

const TRACK_ID = /^[\w-]{1,64}$/;
const KEY = /^(?:(?:[1-9]|1[0-2])[AB])?$/;
const MAX_IDS = 1000;
const MIN_BPM = 40;
const MAX_BPM = 260;
const MAX_FIRST_BEAT = 60;

function isWithin(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && value >= min && value <= max;
}

function isTrackId(value: unknown): value is string {
  return typeof value === 'string' && TRACK_ID.test(value);
}

export function parseTrackFeatures(body: unknown): SharedTrackFeatures | null {
  if (typeof body !== 'object' || body === null) return null;
  const { videoId, bpm, firstBeat, key, energy, drop } = body as Record<string, unknown>;
  if (!isTrackId(videoId) || typeof key !== 'string' || !KEY.test(key)) return null;
  if (!isWithin(bpm, MIN_BPM, MAX_BPM) || !isWithin(firstBeat, 0, MAX_FIRST_BEAT)) return null;
  if (!isWithin(energy, 0, 1) || !isWithin(drop, 0, 1)) return null;
  return { videoId, bpm, firstBeat, key, energy, drop };
}

export function parseTrackIds(body: unknown): string[] | null {
  if (typeof body !== 'object' || body === null) return null;
  const { videoIds } = body as Record<string, unknown>;
  if (!Array.isArray(videoIds) || videoIds.length > MAX_IDS) return null;
  return videoIds.filter(isTrackId);
}
