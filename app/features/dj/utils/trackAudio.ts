import { getTrackBlob } from '@/features/offline/composables/useOfflineDb';
import { downloadStream } from '@/features/player/utils/streamDownload';

import { decodeAudio } from './djEngine';

import type { Track } from '@/features/player/types/player.types';

export async function loadTrackAudio(
  track: Track,
  onProgress: (percent: number) => void,
  signal: AbortSignal
): Promise<AudioBuffer> {
  const saved = await getTrackBlob(track.videoId).catch(() => undefined);
  const blob = saved ?? (await downloadStream(track, onProgress, signal));
  const data = await blob.arrayBuffer();
  signal.throwIfAborted();
  return decodeAudio(data);
}
