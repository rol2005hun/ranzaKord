import { isAllowedImageUrl } from './imageHosts';

import type { ListenDevice, ListenMode, ListenSource } from '../models/ListenEvent';
import type { TrackMetadata, TrackStatInput } from '../types/trackStat.types';

const TRACK_ID = /^[\w-]{1,64}$/;
const MAX_TEXT_LENGTH = 300;
const MAX_URL_LENGTH = 2000;
const MAX_DURATION_SECONDS = 24 * 60 * 60;
const MAX_EFFECTS = 10;
const MAX_EFFECT_LENGTH = 30;
const MAX_PLAYBACK_SPEED = 2;
const REPORT_GRACE_SECONDS = 15;
const MAX_TRACKED_USERS = 5000;

const SOURCES: readonly ListenSource[] = [
  'playlist',
  'radio',
  'search',
  'album',
  'artist',
  'direct'
];
const MODES: readonly ListenMode[] = ['normal', 'minimalist', 'musicvideo', 'karaoke', 'lyrics'];
const DEVICES: readonly ListenDevice[] = ['desktop', 'mobile', 'web'];

const lastReportAt = new Map<string, number>();

function toText(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, MAX_TEXT_LENGTH) : '';
}

function toSeconds(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.min(MAX_DURATION_SECONDS, Math.max(0, Math.round(value)));
}

function toOption<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return options.find((option) => option === value) ?? fallback;
}

function toImageUrl(value: unknown): string {
  return typeof value === 'string' && value.length <= MAX_URL_LENGTH && isAllowedImageUrl(value)
    ? value
    : '';
}

export function parseTrackStat(body: unknown): TrackStatInput | null {
  if (typeof body !== 'object' || body === null) return null;
  const input = body as Record<string, unknown>;
  if (typeof input.trackId !== 'string' || !TRACK_ID.test(input.trackId)) return null;
  if (typeof input.listeningSeconds !== 'number' || !Number.isFinite(input.listeningSeconds)) {
    return null;
  }

  return {
    trackId: input.trackId,
    title: toText(input.title),
    artist: toText(input.artist),
    thumbnailUrl: toImageUrl(input.thumbnailUrl),
    durationSeconds: toSeconds(input.durationSeconds),
    listeningSeconds: toSeconds(input.listeningSeconds),
    skipped: input.skipped === true,
    source: toOption(input.source, SOURCES, 'direct'),
    mode: toOption(input.mode, MODES, 'normal'),
    device: toOption(input.device, DEVICES, 'web'),
    effects: Array.isArray(input.effects)
      ? input.effects
          .filter((effect): effect is string => typeof effect === 'string')
          .slice(0, MAX_EFFECTS)
          .map((effect) => effect.slice(0, MAX_EFFECT_LENGTH))
      : []
  };
}

export function mergeTrackMetadata(
  stored: Partial<TrackMetadata> | null,
  incoming: TrackMetadata
): TrackMetadata {
  return {
    title: stored?.title || incoming.title,
    artist: stored?.artist || incoming.artist,
    thumbnailUrl: incoming.thumbnailUrl || stored?.thumbnailUrl || '',
    durationSeconds: stored?.durationSeconds || incoming.durationSeconds
  };
}

export function limitListening(
  userId: string,
  listeningSeconds: number,
  now: number = Date.now()
): number {
  const previousAt = lastReportAt.get(userId);
  if (previousAt === undefined && lastReportAt.size >= MAX_TRACKED_USERS) lastReportAt.clear();
  lastReportAt.set(userId, now);
  if (previousAt === undefined) return listeningSeconds;

  const elapsedSeconds = Math.max(0, now - previousAt) / 1000;
  const possibleSeconds = Math.floor(elapsedSeconds * MAX_PLAYBACK_SPEED) + REPORT_GRACE_SECONDS;
  return Math.min(listeningSeconds, possibleSeconds);
}
