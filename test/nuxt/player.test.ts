import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { usePlayer } from '../../app/features/player/composables/usePlayer';
import { usePlayerStore } from '../../app/features/player/stores/usePlayerStore';
import { useOfflineStore } from '../../app/features/offline/stores/useOfflineStore';
import { mockNuxtImport } from '@nuxt/test-utils/runtime';
import { nextTick } from 'vue';
import type { Pinia } from 'pinia';
import type { Track } from '@/features/player/types/player.types';

mockNuxtImport('useI18n', () => {
  return () => ({
    t: (key: string) => key
  });
});

const fetchSpy = vi.hoisted(() => vi.fn().mockResolvedValue([]));
mockNuxtImport('$fetch', () => fetchSpy);

describe('usePlayer', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    localStorage.clear();
    useCookie('player_last_playback').value = null;
    useOfflineStore().getObjectUrl = vi.fn().mockResolvedValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const mockTrack = {
    videoId: 'v1',
    title: 'T1',
    artist: 'A1',
    durationSeconds: 100,
    thumbnailUrl: ''
  };

  class MockAudioElement {
    src = '';
    currentTime = 0;
    duration = 100;
    volume = 1;
    listeners: Record<string, Array<() => void>> = {};

    addEventListener(event: string, fn: () => void) {
      if (!this.listeners[event]) this.listeners[event] = [];
      this.listeners[event].push(fn);
    }
    removeEventListener(event: string, fn: () => void) {
      if (!this.listeners[event]) return;
      this.listeners[event] = this.listeners[event].filter((f) => f !== fn);
    }
    dispatchEvent(event: string) {
      if (this.listeners[event]) {
        this.listeners[event].forEach((fn) => fn());
      }
    }
    async play() {
      return Promise.resolve();
    }
    pause() {}
    load() {}
  }

  it('binds audio and updates state', async () => {
    const { bindAudio } = usePlayer();
    const store = usePlayerStore();
    const mockAudio = new MockAudioElement() as unknown as HTMLAudioElement;
    const mockAudio2 = new MockAudioElement() as unknown as HTMLAudioElement;

    bindAudio(mockAudio, mockAudio2);

    // Simulate timeupdate
    mockAudio.currentTime = 50;
    (mockAudio as unknown as MockAudioElement).dispatchEvent('timeupdate');
    expect(store.currentTimeSeconds).toBe(50);

    // Simulate play/pause
    (mockAudio as unknown as MockAudioElement).dispatchEvent('play');
    expect(store.isPlaying).toBe(true);

    (mockAudio as unknown as MockAudioElement).dispatchEvent('pause');
    expect(store.isPlaying).toBe(false);

    // Simulate ended
    (mockAudio as unknown as MockAudioElement).dispatchEvent('ended');
    expect(store.isPlaying).toBe(false);

    // Simulate error
    (mockAudio as unknown as MockAudioElement).dispatchEvent('error');
    expect(store.error).toBeDefined();
  });

  it('playTrack sets track and plays audio', async () => {
    const { playTrack, bindAudio, currentTrack, isPlaying } = usePlayer();
    const mockAudio = new MockAudioElement() as unknown as HTMLAudioElement;
    const mockAudio2 = new MockAudioElement() as unknown as HTMLAudioElement;
    vi.spyOn(mockAudio, 'play').mockResolvedValue();

    bindAudio(mockAudio, mockAudio2);
    await playTrack(mockTrack);
    await nextTick();

    expect(currentTrack.value).toEqual(mockTrack);
    expect(mockAudio.src).toContain('v=v1');
    expect(isPlaying.value).toBe(true);
    expect(mockAudio.play).toHaveBeenCalled();
  });

  it('playTrack toggles play if same track', async () => {
    const { playTrack, bindAudio } = usePlayer();
    const mockAudio = new MockAudioElement() as unknown as HTMLAudioElement;
    const mockAudio2 = new MockAudioElement() as unknown as HTMLAudioElement;
    bindAudio(mockAudio, mockAudio2);

    await playTrack(mockTrack); // First play
    const store = usePlayerStore();
    store.isPlaying = true;

    // Play same track again should pause
    const pauseSpy = vi.spyOn(mockAudio, 'pause');
    await playTrack(mockTrack);

    expect(pauseSpy).toHaveBeenCalled();
  });

  it('controls work correctly', async () => {
    const { bindAudio, pause, resume, seek, setVolume, toggleShuffle, toggleRepeat } = usePlayer();
    const store = usePlayerStore();
    const mockAudio = new MockAudioElement() as unknown as HTMLAudioElement;
    const mockAudio2 = new MockAudioElement() as unknown as HTMLAudioElement;
    bindAudio(mockAudio, mockAudio2);

    const pauseSpy = vi.spyOn(mockAudio, 'pause');
    pause();
    expect(pauseSpy).toHaveBeenCalled();
    expect(store.isPlaying).toBe(false);

    const playSpy = vi.spyOn(mockAudio, 'play').mockResolvedValue();
    store.currentTrack = { videoId: 'test' } as unknown as Track;
    resume();
    expect(playSpy).toHaveBeenCalled();

    seek(30);
    expect(mockAudio.currentTime).toBe(30);
    expect(store.currentTimeSeconds).toBe(30);

    setVolume(0.5);
    expect(store.volume).toBe(0.5);
    // Note: Since useAudioVisualizer handles the volume logic now, we mock it or just assume it is set appropriately.

    toggleShuffle();
    expect(store.playbackOrder).toBe('random');

    toggleRepeat();
    expect(store.repeatMode).toBe('all');
    toggleRepeat();
    expect(store.repeatMode).toBe('one');
    toggleRepeat();
    expect(store.repeatMode).toBe('off');

    const trackToAdd = { ...mockTrack, videoId: 'q1' };
    const { addToQueue } = usePlayer();
    addToQueue(trackToAdd);
    expect(store.queue[0]).toEqual(expect.objectContaining(trackToAdd));

    // Access computeds to increase coverage
    const {
      isLoading,
      durationSeconds,
      error,
      repeatMode,
      hasNext,
      hasPrev,
      audioElement,
      audioElement1,
      audioElement2
    } = usePlayer();

    expect(isLoading.value).toBe(false);
    expect(durationSeconds.value).toBe(0);
    expect(error.value).toBeNull();
    expect(repeatMode.value).toBe('off');
    expect(hasNext.value).toBe(false);
    expect(hasPrev.value).toBe(false);
    expect(audioElement.value).toEqual(mockAudio);
    expect(audioElement1.value).toEqual(mockAudio);
    expect(audioElement2.value).toEqual(mockAudio2);
  });

  it('playNext and playPrev', async () => {
    const { playNext, playPrev, bindAudio, setQueue } = usePlayer();
    const store = usePlayerStore();
    const mockAudio = new MockAudioElement() as unknown as HTMLAudioElement;
    const mockAudio2 = new MockAudioElement() as unknown as HTMLAudioElement;
    bindAudio(mockAudio, mockAudio2);

    setQueue([mockTrack, { ...mockTrack, videoId: 'v2' }]);
    store.setTrack(mockTrack);

    playNext();
    await nextTick();
    expect(store.currentTrack?.videoId).toBe('v2');

    // Play prev
    playPrev();
    await nextTick();
    expect(store.currentTrack?.videoId).toBe('v1');
  });

  it('playQueue plays from index', async () => {
    const { playQueue, bindAudio } = usePlayer();
    const store = usePlayerStore();
    const mockAudio = new MockAudioElement() as unknown as HTMLAudioElement;
    const mockAudio2 = new MockAudioElement() as unknown as HTMLAudioElement;
    bindAudio(mockAudio, mockAudio2);

    const t2 = { ...mockTrack, videoId: 'v2' };
    playQueue([mockTrack, t2], 1);
    await nextTick();

    expect(store.queue.length).toBe(2);
    expect(store.currentTrack?.videoId).toBe('v2');
  });

  it('toggleKaraoke works', () => {
    const { toggleKaraoke } = usePlayer();
    const store = usePlayerStore();
    store.isKaraoke = false;
    toggleKaraoke();
    expect(store.isKaraoke).toBe(true);
  });

  it('playTrack handles play error', async () => {
    const { playTrack, bindAudio } = usePlayer();
    const store = usePlayerStore();
    const mockAudio = new MockAudioElement() as unknown as HTMLAudioElement;
    const mockAudio2 = new MockAudioElement() as unknown as HTMLAudioElement;
    vi.spyOn(mockAudio, 'play').mockRejectedValue(new Error('play error'));

    bindAudio(mockAudio, mockAudio2);
    await playTrack(mockTrack);
    await nextTick();

    expect(store.error).toBe('Failed to load stream. Are you signed in?');
    expect(useToast().toasts.value.some((toast) => toast.variant === 'danger')).toBe(true);
  });

  it('autoplay watcher fetches radio next', async () => {
    usePlayer();
    const store = usePlayerStore();
    store.currentTrack = mockTrack;
    // Setup the specific mock resolution for this test
    fetchSpy.mockResolvedValueOnce([{ videoId: 'v10', title: 'Related' }] as unknown as Track[]);

    store.autoplayEnabled = true;
    await nextTick();
    await new Promise((r) => setTimeout(r, 0)); // let promises resolve

    expect(fetchSpy).toHaveBeenCalled();
  });

  describe('track changes', () => {
    const secondTrack = { ...mockTrack, videoId: 'v2' };

    function getStatReports() {
      return fetchSpy.mock.calls
        .filter(([url]) => String(url).includes('/api/player/track-stat'))
        .map(([, options]) => (options as { body: { trackId: string } }).body);
    }

    async function startQueue(tracks: Track[]) {
      setActivePinia(useNuxtApp().$pinia as Pinia);
      fetchSpy.mockResolvedValue([]);
      const store = usePlayerStore();
      store.crossfadeEnabled = false;
      store.autoplayEnabled = false;
      store.repeatMode = 'off';
      useAuthStore().setUser({
        sub: 'u1',
        name: 'User',
        email: 'user@example.com',
        picture: '',
        hasAccess: true
      });
      const player = usePlayer();
      const audio = new MockAudioElement();
      const nextAudio = new MockAudioElement();
      player.bindAudio(
        audio as unknown as HTMLAudioElement,
        nextAudio as unknown as HTMLAudioElement
      );
      player.setQueue(tracks);
      await player.playTrack(mockTrack, false, true);
      fetchSpy.mockClear();
      return { player, audio, store };
    }

    it('reports a finished track only once', async () => {
      const { audio } = await startQueue([mockTrack, secondTrack]);
      audio.currentTime = 95;
      audio.dispatchEvent('timeupdate');
      audio.currentTime = 100;
      audio.dispatchEvent('ended');
      await nextTick();

      expect(getStatReports()).toEqual([
        expect.objectContaining({ trackId: 'v1', listeningSeconds: 100, skipped: false })
      ]);
    });

    it('reports the outgoing track when crossfading', async () => {
      const { audio, store } = await startQueue([mockTrack, secondTrack]);
      store.crossfadeEnabled = true;
      store.crossfadeDuration = 5;
      audio.currentTime = 96;
      audio.dispatchEvent('timeupdate');

      expect(store.currentTrack?.videoId).toBe('v2');
      expect(getStatReports()).toEqual([
        expect.objectContaining({ trackId: 'v1', listeningSeconds: 96, skipped: false })
      ]);
    });

    it('loads more tracks when crossfading near the end of the queue', async () => {
      const { audio, store } = await startQueue([mockTrack, secondTrack]);
      store.autoplayEnabled = true;
      await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalled());
      await new Promise((resolve) => setTimeout(resolve, 20));
      fetchSpy.mockClear();
      store.crossfadeEnabled = true;
      store.crossfadeDuration = 5;
      audio.currentTime = 96;
      audio.dispatchEvent('timeupdate');

      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/api/player/radio'),
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('does not crossfade away from a repeated track', async () => {
      const { audio, store } = await startQueue([mockTrack, secondTrack]);
      store.crossfadeEnabled = true;
      store.crossfadeDuration = 5;
      store.repeatMode = 'one';
      audio.currentTime = 96;
      audio.dispatchEvent('timeupdate');

      expect(store.currentTrack?.videoId).toBe('v1');
    });

    it('stops loading when there is no next track', async () => {
      const { player, store } = await startQueue([mockTrack]);
      store.autoplayEnabled = true;
      await player.playNext();

      expect(store.isLoading).toBe(false);
    });
  });
});
