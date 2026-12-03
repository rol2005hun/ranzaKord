import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

import { isTauriApp } from '@/utils/tauri';

type TaskbarMediaAction = 'prev' | 'toggle' | 'next';

export default defineNuxtPlugin(() => {
  if (!import.meta.client || !isTauriApp()) return;
  if (/android|ios|iphone|ipad/i.test(navigator.userAgent)) return;

  const player = usePlayer();
  const playerStore = usePlayerStore();

  listen<TaskbarMediaAction>('taskbar-media-control', (event) => {
    if (event.payload === 'prev') {
      player.playPrev();
    } else if (event.payload === 'toggle') {
      player.togglePlay();
    } else if (event.payload === 'next') {
      player.playNext();
    }
  }).catch(() => {});

  watch(
    () => playerStore.isPlaying,
    (isPlaying) => {
      invoke('update_taskbar_playback_state', { isPlaying }).catch(() => {});
    },
    { immediate: true }
  );
});
