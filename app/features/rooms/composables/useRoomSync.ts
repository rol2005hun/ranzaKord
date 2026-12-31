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
let boundAudio: HTMLAudioElement | null = null;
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

  function isAtEnd(audio: HTMLAudioElement): boolean {
    return audio.duration > 0 && getTargetPosition() > audio.duration - TRACK_END_SECONDS;
  }

  function hasTrackEnded(): boolean {
    const audio = player.audioElement.value;
    return audio !== null && isAtEnd(audio);
  }

  function restart(): void {
    player.local.seek(getTargetPosition());
    player.local.resume();
  }

  function checkAudioElement(): void {
    const audio = player.audioElement1.value;
    if (audio === boundAudio) return;
    if (boundAudio) {
      loadedItemId = null;
      isLoadingItem = false;
      roomStore.isHeld = false;
    }
    boundAudio = audio;
  }

  function adoptCurrentTrack(item: RoomQueueItem, audio: HTMLAudioElement): void {
    const isSameTrack = playerStore.currentTrack?.videoId === item.videoId;
    const isReady = audio.readyState > 0 && !audio.ended;
    if (loadedItemId || !isSameTrack || !isReady || playerStore.error) return;
    loadedItemId = item.itemId;
    shownItemId = item.itemId;
  }

  function correctDrift(audio: HTMLAudioElement): void {
    const target = getTargetPosition();
    if (audio.seeking || isAtEnd(audio)) return;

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
    const audio = player.audioElement.value;
    if (!playback || !audio) return;
    checkAudioElement();
    const { item, isPlaying } = playback;

    if (!item) {
      if (playerStore.isPlaying) player.local.pause();
      return;
    }
    adoptCurrentTrack(item, audio);
    if (loadedItemId !== item.itemId) {
      if (isPlaying && !roomStore.isHeld) await loadItem(item);
      else showItem(item);
      return;
    }
    if (roomStore.isHeld || isLoadingItem || playerStore.isLoading || playerStore.error) return;

    if (!isPlaying) {
      if (playerStore.isPlaying) player.local.pause();
      const target = getTargetPosition();
      if (Math.abs(audio.currentTime - target) > PAUSED_DRIFT_SECONDS) player.local.seek(target);
      return;
    }
    if (audio.ended) {
      if (isAtEnd(audio)) getPlayerRemote()?.onTrackEnded();
      else restart();
      return;
    }
    if (!playerStore.isPlaying) {
      restart();
      return;
    }
    correctDrift(audio);
  }

  function jump(): void {
    const item = roomStore.room?.playback.item;
    const isReady = item && loadedItemId === item.itemId && !isLoadingItem;
    if (!isReady || roomStore.isHeld || playerStore.isLoading || playerStore.error) {
      void sync();
      return;
    }
    lastSeekAt = Date.now();
    player.local.setRateCorrection(1);
    player.local.seek(getTargetPosition());
  }

  function hold(): void {
    roomStore.isHeld = true;
    player.local.pause();
  }

  function release(): void {
    roomStore.isHeld = false;
    if (playerStore.error) loadedItemId = null;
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
    boundAudio = null;
    player.local.setRateCorrection(1);
  }

  return { sync, jump, getTargetPosition, hold, release, hasTrackEnded, startSync, stopSync };
}
