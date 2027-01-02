import { getPlaybackSurface } from '../utils/playbackSurface';
import { usePlayerStore } from '../stores/usePlayerStore';
import { usePlayer } from './usePlayer';

export function useActivePlayback() {
  const store = usePlayerStore();
  const player = usePlayer();

  const hasSurface = computed(() => getPlaybackSurface() !== null);
  const source = computed(() => getPlaybackSurface()?.getState() ?? store);
  const track = computed(() => {
    const surface = getPlaybackSurface();
    return surface ? surface.getState().track : store.currentTrack;
  });
  const isPlaying = computed(() => source.value.isPlaying);
  const isLoading = computed(() => source.value.isLoading);

  function toggle(): void {
    const surface = getPlaybackSurface();
    if (surface) surface.toggle();
    else player.togglePlay();
  }

  function play(): void {
    const surface = getPlaybackSurface();
    if (!surface) player.resume();
    else if (!isPlaying.value) surface.toggle();
  }

  function pause(): void {
    const surface = getPlaybackSurface();
    if (!surface) player.pause();
    else if (isPlaying.value) surface.toggle();
  }

  function next(): void {
    const surface = getPlaybackSurface();
    if (surface) surface.next();
    else void player.playNext();
  }

  function prev(): void {
    const surface = getPlaybackSurface();
    if (surface) surface.prev();
    else player.playPrev();
  }

  return { hasSurface, track, isPlaying, isLoading, toggle, play, pause, next, prev };
}
