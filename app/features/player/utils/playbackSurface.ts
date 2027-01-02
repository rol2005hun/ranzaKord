import { getPlayerRemote } from './playerRemote';

import type { PlaybackSurface } from '@/features/player/types/player.types';

const playbackSurface = shallowRef<PlaybackSurface | null>(null);

export function getPlaybackSurface(): PlaybackSurface | null {
  return getPlayerRemote() ? null : playbackSurface.value;
}

export function setPlaybackSurface(surface: PlaybackSurface | null): void {
  playbackSurface.value = surface;
}
