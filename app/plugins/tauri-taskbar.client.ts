import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

import { isTauriApp } from '@/utils/tauri';

type TaskbarMediaAction = 'shuffle' | 'prev' | 'toggle' | 'next' | 'repeat';

export default defineNuxtPlugin(() => {
  if (!import.meta.client || !isTauriApp()) return;
  if (/android|ios|iphone|ipad/i.test(navigator.userAgent)) return;

  const player = usePlayer();
  const playerStore = usePlayerStore();

  let unlistenControl: (() => void) | null = null;
  let isDisposed = false;

  listen<TaskbarMediaAction>('taskbar-media-control', (event) => {
    if (event.payload === 'shuffle') {
      player.toggleShuffle();
    } else if (event.payload === 'prev') {
      player.playPrev();
    } else if (event.payload === 'toggle') {
      if (!playerStore.isLoading) {
        player.togglePlay();
      }
    } else if (event.payload === 'next') {
      player.playNext();
    } else if (event.payload === 'repeat') {
      player.toggleRepeat();
    }
  })
    .then((unlisten) => {
      if (isDisposed) {
        unlisten();
      } else {
        unlistenControl = unlisten;
      }
    })
    .catch(() => {});

  window.addEventListener('beforeunload', () => {
    isDisposed = true;
    unlistenControl?.();
    unlistenControl = null;
  });

  watch(
    [
      () => playerStore.isPlaying,
      () => playerStore.isLoading,
      () => playerStore.playbackOrder === 'random',
      () => playerStore.repeatMode
    ],
    ([isPlaying, isLoading, isShuffled, repeatMode]) => {
      invoke('update_taskbar_playback_state', {
        isPlaying,
        isLoading,
        isShuffled,
        repeatMode
      }).catch(() => {});
    },
    { immediate: true }
  );
});
