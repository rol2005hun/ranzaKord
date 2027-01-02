import { getPlaybackSurface, setPlaybackSurface } from '@/features/player/utils/playbackSurface';

import type { DeckId } from '../types/dj.types';
import type { PlaybackSurface } from '@/features/player/types/player.types';

const DECKS: DeckId[] = ['a', 'b'];
const SEEK_ACTIONS: MediaSessionAction[] = ['seekto', 'seekbackward', 'seekforward'];

export function useDjPlayback() {
  const store = useDjStore();
  const controls = useDjControls();
  const autoMix = useDjAutoMix();
  const player = usePlayer();
  const { t } = useI18n({ useScope: 'global' });

  const isPlaying = computed(() => DECKS.some((id) => store.decks[id].isPlaying));

  function toggle(): void {
    const playing = DECKS.filter((id) => store.decks[id].isPlaying);
    if (playing.length > 0) playing.forEach((id) => controls.toggle(id));
    else if (store.decks[store.liveDeck].status === 'ready') controls.toggle(store.liveDeck);
  }

  function next(): void {
    const isReady = DECKS.every((id) => store.decks[id].status === 'ready');
    if (store.isAutoMixing && isReady && !autoMix.isMixing.value) autoMix.mixNow();
  }

  function prev(): void {
    controls.goToCue(store.liveDeck, 'start');
  }

  const surface: PlaybackSurface = {
    getState: () => {
      const { track, status, position, duration, tempo } = store.decks[store.liveDeck];
      return {
        track,
        isPlaying: isPlaying.value,
        isLoading: status === 'loading' && !isPlaying.value,
        position,
        duration,
        speed: 1 + tempo / 100,
        label: t('dj.title')
      };
    },
    toggle,
    next,
    prev
  };

  function showMediaSession(): void {
    if (!('mediaSession' in navigator)) return;
    const { mediaSession } = navigator;
    const { track } = store.decks[store.liveDeck];
    mediaSession.metadata = track
      ? new MediaMetadata({
          title: track.title,
          artist: track.artist,
          album: t('dj.title'),
          artwork: track.thumbnailUrl ? [{ src: track.thumbnailUrl }] : []
        })
      : null;
    mediaSession.playbackState = isPlaying.value ? 'playing' : 'paused';
    mediaSession.setPositionState();
    mediaSession.setActionHandler('play', () => {
      if (!isPlaying.value) toggle();
    });
    for (const action of ['pause', 'stop'] as const) {
      mediaSession.setActionHandler(action, () => {
        if (isPlaying.value) toggle();
      });
    }
    mediaSession.setActionHandler('nexttrack', next);
    mediaSession.setActionHandler('previoustrack', prev);
    for (const action of SEEK_ACTIONS) mediaSession.setActionHandler(action, null);
  }

  onMounted(() => setPlaybackSurface(surface));

  watch(
    [
      () => getPlaybackSurface() === surface,
      isPlaying,
      () => store.decks[store.liveDeck].track?.videoId
    ],
    ([isActive], [wasActive]) => {
      if (isActive) showMediaSession();
      else if (wasActive) player.restoreMediaSession();
    }
  );

  onBeforeUnmount(() => {
    setPlaybackSurface(null);
    player.restoreMediaSession();
  });
}
