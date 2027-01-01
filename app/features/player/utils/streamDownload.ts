import {
  getLocalStreamUrl,
  isLocalStreamUrl,
  pauseLocalStream
} from '@/features/player/utils/localStream';
import { signStreamUrl } from '@/features/player/utils/streamUrl';

import type { Track } from '@/features/player/types/player.types';

const DOWNLOAD_CHUNK_SIZE = 2 * 1024 * 1024;

function parseContentRangeTotal(header: string | null): number {
  if (!header) return 0;
  const match = /\/(\d+)$/.exec(header.trim());
  if (!match?.[1]) return 0;
  const total = Number.parseInt(match[1], 10);
  return Number.isNaN(total) ? 0 : total;
}

export async function downloadStream(
  track: Track,
  onProgress: (percent: number) => void,
  signal?: AbortSignal
): Promise<Blob> {
  const getServerUrl = () => signStreamUrl(useApiUrl(`/api/stream?v=${track.videoId}`));
  let streamUrl = (await getLocalStreamUrl(track.videoId)) ?? (await getServerUrl());
  const chunks: Uint8Array[] = [];
  let received = 0;
  let offset = 0;
  let totalBytes = 0;
  let mimeType = 'audio/webm';
  let hasRestarted = false;
  const estimatedTotal = track.durationSeconds > 0 ? Math.round(track.durationSeconds * 16_000) : 0;

  while (true) {
    const rangeEnd = offset + DOWNLOAD_CHUNK_SIZE - 1;
    const response = await fetch(streamUrl, {
      headers: {
        Range: `bytes=${offset}-${rangeEnd}`
      },
      signal
    });

    if (response.status === 416 && offset > 0) {
      break;
    }
    const isLocalFailure = !response.ok && isLocalStreamUrl(streamUrl);
    if (isLocalFailure || (response.status === 410 && offset > 0 && !hasRestarted)) {
      if (isLocalFailure) {
        pauseLocalStream(streamUrl);
        streamUrl = await getServerUrl();
      } else {
        hasRestarted = true;
      }
      chunks.length = 0;
      received = 0;
      offset = 0;
      totalBytes = 0;
      continue;
    }
    if (!response.ok) throw new Error('Stream fetch failed');

    if (offset === 0) {
      const responseType = response.headers.get('content-type');
      if (responseType) {
        mimeType = responseType.split(';')[0]?.trim() || 'audio/webm';
      }
    }

    const contentRange = response.headers.get('content-range');
    const parsedTotal = parseContentRangeTotal(contentRange);
    if (parsedTotal > 0) {
      totalBytes = parsedTotal;
    } else if (totalBytes <= 0 && response.status !== 206) {
      const contentLength = response.headers.get('content-length');
      const parsedLength = contentLength ? Number.parseInt(contentLength, 10) : 0;
      if (!Number.isNaN(parsedLength) && parsedLength > 0) {
        totalBytes = parsedLength;
      }
    }

    const progressTotal = totalBytes > 0 ? totalBytes : estimatedTotal;

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No readable stream');

    let chunkReceived = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.length;
        chunkReceived += value.length;
        if (progressTotal > 0) {
          onProgress(Math.min(95, Math.round((received / progressTotal) * 100)));
        }
      }
    }

    if (chunkReceived === 0) {
      break;
    }

    offset += chunkReceived;

    if (response.status !== 206 && !contentRange) {
      break;
    }

    if (totalBytes > 0 && offset >= totalBytes) {
      break;
    }
  }

  return new Blob(chunks as BlobPart[], { type: mimeType });
}
