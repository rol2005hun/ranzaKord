import { getPlayerRemote } from '@/features/player/utils/playerRemote';
import { getExpectedPosition, getSyncAction } from '@/features/rooms/utils/roomSync';

import type { Track } from '@/features/player/types/player.types';
import type { RoomQueueItem } from '#shared/types/room.types';

const SYNC_INTERVAL_MS = 1000;
const SEEK_COOLDOWN_MS = 3000;
const PAUSED_DRIFT_SECONDS = 0.3;
const TRACK_END_SECONDS = 1;

let loadedItemId: string | null = null;
let shownItemId: string | null = null;
let lastSeekAt = 0;
let isLoadingItem = false;
let syncTimer: ReturnType<typeof setInterval> | null = null;

export function toPlayerTrack(item: RoomQueueItem): Track {
  const { videoId, title, artist, thumbnailUrl, durationSeconds } = item;
  return { videoId, title, artist, thumbnailUrl, durationSeconds };
}

export function useRoomSync() {
  const roomStore = useRoomStore();
  const playerStore = usePlayerStore();
  const player = usePlayer();

  function getTargetPosition(): number {
    const playback = roomStore.room?.playback;
    return playback ? getExpectedPosition(playback, roomStore.getServerNow()) : 0;
  }

  async function loadItem(item: RoomQueueItem): Promise<void> {
    const isShown = shownItemId === item.itemId;
    loadedItemId = item.itemId;
    shownItemId = item.itemId;
    isLoadingItem = true;
    try {
      await player.local.playTrack(toPlayerTrack(item), getTargetPosition(), isShown);
    } finally {
      if (loadedItemId === item.itemId) isLoadingItem = false;
    }
    if (loadedItemId === item.itemId) await sync();
  }

  function showItem(item: RoomQueueItem): void {
    player.local.pause();
    if (shownItemId !== item.itemId) {
      shownItemId = item.itemId;
      playerStore.setTrack(toPlayerTrack(item));
    }
    playerStore.currentTimeSeconds = getTargetPosition();
  }

  function correctDrift(audio: HTMLAudioElement): void {
    const target = getTargetPosition();
    const isNearEnd = audio.duration > 0 && target > audio.duration - TRACK_END_SECONDS;
    if (audio.seeking || audio.ended || isNearEnd) return;

    const action = getSyncAction(audio.currentTime, target);
    if (action.type === 'rate') {
      player.local.setRateCorrection(action.rate);
    } else if (Date.now() - lastSeekAt > SEEK_COOLDOWN_MS) {
      lastSeekAt = Date.now();
      player.local.setRateCorrection(1);
      player.local.seek(target);
    }
  }

  async function sync(): Promise<void> {
    const playback = roomStore.room?.playback;
    if (!playback) return;
    const { item, isPlaying } = playback;

    if (!item) {
      if (playerStore.isPlaying) player.local.pause();
      return;
    }
    if (loadedItemId !== item.itemId) {
      if (isPlaying) await loadItem(item);
      else showItem(item);
      return;
    }
    if (isLoadingItem || playerStore.isLoading || playerStore.error) return;

    const audio = player.audioElement.value;
    if (!audio) return;
    if (!isPlaying) {
      if (playerStore.isPlaying) player.local.pause();
      const target = getTargetPosition();
      if (Math.abs(audio.currentTime - target) > PAUSED_DRIFT_SECONDS) player.local.seek(target);
      return;
    }
    if (audio.ended) {
      getPlayerRemote()?.onTrackEnded();
      return;
    }
    if (!playerStore.isPlaying) {
      player.local.seek(getTargetPosition());
      player.local.resume();
      return;
    }
    correctDrift(audio);
  }

  function reload(): void {
    loadedItemId = null;
    void sync();
  }

  function startSync(): void {
    if (syncTimer) return;
    syncTimer = setInterval(() => void sync(), SYNC_INTERVAL_MS);
  }

  function stopSync(): void {
    if (syncTimer) clearInterval(syncTimer);
    syncTimer = null;
    loadedItemId = null;
    shownItemId = null;
    isLoadingItem = false;
    lastSeekAt = 0;
    player.local.setRateCorrection(1);
  }

  return { sync, reload, startSync, stopSync };
}
