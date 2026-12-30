import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, describe, expect, it, vi } from 'vitest';

import MiniPlayer from '@/features/player/components/MiniPlayer.vue';

describe('MiniPlayer', () => {
  afterEach(() => {
    useLayoutStore().isMiniPlayer = false;
    usePlayerStore().currentTrack = null;
  });

  it('stays hidden in the full window', async () => {
    const wrapper = await mountSuspended(MiniPlayer);
    expect(wrapper.find('.mini-player').exists()).toBe(false);
  });

  it('shows the track and toggles always on top', async () => {
    usePlayerStore().currentTrack = {
      videoId: 'v1',
      title: 'Tengerszint',
      artist: 'Artist',
      thumbnailUrl: 'https://example.com/cover.jpg',
      durationSeconds: 192
    };
    useLayoutStore().isMiniPlayer = true;
    const wrapper = await mountSuspended(MiniPlayer);

    expect(wrapper.find('.mini-player__title').text()).toBe('Tengerszint');
    expect(wrapper.find('.mini-player__image').attributes('src')).toContain('cover.jpg');

    const pin = wrapper.find('.mini-player__window button');
    expect(pin.attributes('aria-pressed')).toBe('true');
    await pin.trigger('click');
    expect(pin.attributes('aria-pressed')).toBe('false');
  });

  it('names the next track in the queue', async () => {
    const track = { artist: 'Artist', thumbnailUrl: '', durationSeconds: 192 };
    const queue = ['First', 'Second'].map((title) => ({ ...track, title, videoId: title }));
    const playerStore = usePlayerStore();
    playerStore.queue = queue;
    playerStore.currentTrack = queue[0]!;
    useLayoutStore().isMiniPlayer = true;
    const wrapper = await mountSuspended(MiniPlayer);
    expect(wrapper.find('.mini-player__next').text()).toBe('Up next: Second');

    playerStore.queue = [];
    await nextTick();
    expect(wrapper.find('.mini-player__next').text()).toBe('ranzaKord');
  });

  it('disables playback without a track', async () => {
    useLayoutStore().isMiniPlayer = true;
    const wrapper = await mountSuspended(MiniPlayer);
    expect(wrapper.find('.mini-player__btn--play').attributes('disabled')).toBeDefined();
    expect(wrapper.find('.mini-player__seek').attributes('disabled')).toBeDefined();
  });

  it('returns to the full window on a double click outside the buttons', async () => {
    const layoutStore = useLayoutStore();
    const toggle = vi.spyOn(layoutStore, 'toggleMiniPlayer').mockResolvedValue();
    layoutStore.isMiniPlayer = true;
    const wrapper = await mountSuspended(MiniPlayer);

    await wrapper.find('.mini-player__window button').trigger('mousedown', { detail: 2 });
    expect(toggle).not.toHaveBeenCalled();
    await wrapper.find('.mini-player__window').trigger('mousedown', { detail: 2 });
    expect(toggle).toHaveBeenCalledOnce();
  });
});
