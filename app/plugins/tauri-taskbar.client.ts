import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

import { useActivePlayback } from '@/features/player/composables/useActivePlayback';
import { isTauriApp } from '@/utils/tauri';

type TaskbarMediaAction = 'shuffle' | 'prev' | 'toggle' | 'next' | 'repeat';

export default defineNuxtPlugin(() => {
  if (!import.meta.client || !isTauriApp()) return;
  if (/android|ios|iphone|ipad/i.test(navigator.userAgent)) return;

  const player = usePlayer();
  const playerStore = usePlayerStore();
  const playback = useActivePlayback();

  let unlistenControl: (() => void) | null = null;
  let isDisposed = false;

  listen<TaskbarMediaAction>('taskbar-media-control', (event) => {
    if (event.payload === 'shuffle') {
      if (!playback.hasSurface.value) player.toggleShuffle();
    } else if (event.payload === 'prev') {
      playback.prev();
    } else if (event.payload === 'toggle') {
      if (!playback.isLoading.value) {
        playback.toggle();
      }
    } else if (event.payload === 'next') {
      playback.next();
    } else if (event.payload === 'repeat') {
      if (!playback.hasSurface.value) player.toggleRepeat();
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
      playback.isPlaying,
      playback.isLoading,
      () => !playback.hasSurface.value && playerStore.playbackOrder === 'random',
      () => (playback.hasSurface.value ? 'off' : playerStore.repeatMode)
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
