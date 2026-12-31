import type { PlayerRemote } from '@/features/player/types/player.types';

const playerRemote = shallowRef<PlayerRemote | null>(null);

export function getPlayerRemote(): PlayerRemote | null {
  return playerRemote.value;
}

export function setPlayerRemote(remote: PlayerRemote | null): void {
  playerRemote.value = remote;
}
