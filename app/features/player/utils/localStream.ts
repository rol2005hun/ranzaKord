import { invoke } from '@tauri-apps/api/core';

import { isTauriDesktopApp } from '@/utils/tauri';

import type { LocalStreamKind } from '@/features/player/types/player.types';

const LOCAL_ORIGIN = 'http://kordstream.localhost';
const PREPARE_TIMEOUT_MS = 4000;
const PAUSE_MS = 10 * 60 * 1000;
const MAX_FAILURES_IN_ROW = 3;

const pausedUntil = new Map<string, number>();
let failuresInRow = 0;
let allPausedUntil = 0;

function isSupported(): boolean {
  return isTauriDesktopApp() && /windows/i.test(navigator.userAgent);
}

function rejectAfter(ms: number): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error('Local stream timeout')), ms);
  });
}

function countFailure(): void {
  failuresInRow++;
  if (failuresInRow < MAX_FAILURES_IN_ROW) return;
  failuresInRow = 0;
  allPausedUntil = Date.now() + PAUSE_MS;
}

export function isLocalStreamUrl(url: string): boolean {
  return url.startsWith(LOCAL_ORIGIN);
}

export function pauseLocalStream(url: string): void {
  if (!isLocalStreamUrl(url)) return;
  pausedUntil.set(url, Date.now() + PAUSE_MS);
  countFailure();
}

export async function getLocalStreamUrl(
  videoId: string,
  kind: LocalStreamKind = 'audio'
): Promise<string | null> {
  const url = `${LOCAL_ORIGIN}/${kind}/${videoId}`;
  const resumesAt = Math.max(allPausedUntil, pausedUntil.get(url) ?? 0);
  if (!isSupported() || Date.now() < resumesAt) return null;

  try {
    await Promise.race([
      invoke('prepare_local_stream', { videoId, kind }),
      rejectAfter(PREPARE_TIMEOUT_MS)
    ]);
    failuresInRow = 0;
    return url;
  } catch (error) {
    console.warn('[Player] Local stream unavailable, using the server', { videoId, kind, error });
    pauseLocalStream(url);
    return null;
  }
}

export function resetLocalStreams(): void {
  pausedUntil.clear();
  failuresInRow = 0;
  allPausedUntil = 0;
}
