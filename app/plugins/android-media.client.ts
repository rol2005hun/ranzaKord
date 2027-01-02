import { useActivePlayback } from '@/features/player/composables/useActivePlayback';

declare global {
  interface Window {
    AndroidMedia?: {
      updateState(isPlaying: boolean, title: string, artist: string, imageUrl: string): void;
      stopService(): void;
    };
  }
}

export default defineNuxtPlugin(() => {
  if (!import.meta.client) return;
  if (!window.AndroidMedia && !/android/i.test(navigator.userAgent)) return;

  const playback = useActivePlayback();

  window.addEventListener('android_media_action', (e: Event) => {
    const customEvent = e as CustomEvent<string>;
    switch (customEvent.detail) {
      case 'play':
        playback.play();
        break;
      case 'pause':
        playback.pause();
        break;
      case 'next':
        playback.next();
        break;
      case 'prev':
        playback.prev();
        break;
    }
  });

  watch(
    () => [
      playback.track.value?.videoId,
      playback.track.value?.title,
      playback.track.value?.artist,
      playback.track.value?.thumbnailUrl,
      playback.isPlaying.value
    ],
    () => {
      if (window.AndroidMedia) {
        const track = playback.track.value;
        if (track) {
          window.AndroidMedia.updateState(
            playback.isPlaying.value,
            track.title || '',
            track.artist || '',
            track.thumbnailUrl || ''
          );
        } else {
          window.AndroidMedia.stopService();
        }
      }
    }
  );
});
