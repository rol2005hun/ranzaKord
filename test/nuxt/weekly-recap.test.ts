import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import HomeWeeklyRecap from '@/features/home/components/HomeWeeklyRecap.vue';

import type { VueWrapper } from '@vue/test-utils';

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), playQueue: vi.fn(), togglePlay: vi.fn() }));

mockNuxtImport('$fetch', () => mocks.fetch);
mockNuxtImport('usePlayer', () => () => ({
  isPlaying: { value: true },
  playQueue: mocks.playQueue,
  togglePlay: mocks.togglePlay
}));

const song = { type: 'song', title: 'Song', artist: 'Anna', thumbnailUrl: 'https://example.com/s' };
const recap = {
  week: '2026-12-21',
  seconds: 2340,
  previousSeconds: 360,
  plays: 12,
  topArtist: { name: 'Anna', plays: 3 },
  discovery: { name: 'Bela', plays: 2 },
  topTrack: { ...song, id: 'top', durationSeconds: 100, playCount: 2 }
};

async function mountRecap(): Promise<VueWrapper> {
  const wrapper = await mountSuspended(HomeWeeklyRecap);
  await flushPromises();
  return wrapper;
}

describe('HomeWeeklyRecap', () => {
  let topSongs = [{ ...song, id: 'first' }];

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    topSongs = [{ ...song, id: 'first' }];
    useState('stats-artist-images').value = {};
    useState('stats-artist-images-requested').value = [];
    usePlayerStore().playbackContext = null;
    useAuthStore().user = { sub: 'u', name: 'U', email: '', picture: '', hasAccess: true };
    mocks.fetch.mockImplementation(async (url: string) => {
      if (url.includes('/api/home/weekly')) return recap;
      if (url.includes('/api/search')) return [{ thumbnailUrl: 'https://example.com/artist' }];
      return { topSongs };
    });
  });

  it('shows pictures of the artists', async () => {
    const wrapper = await mountRecap();
    const images = wrapper.findAll('.recap-tile--round img');
    expect(images.map((image) => image.attributes('src'))).toEqual([
      'https://example.com/artist',
      'https://example.com/artist'
    ]);
  });

  it('plays the songs of the artist, then pauses them', async () => {
    const wrapper = await mountRecap();
    const button = wrapper.find('.recap-tile--round button');
    await button.trigger('click');
    await flushPromises();
    expect(mocks.playQueue).toHaveBeenCalledWith([expect.objectContaining({ videoId: 'first' })]);
    expect(usePlayerStore().playbackContext).toMatchObject({ type: 'artist', sourceId: 'Anna' });
    await button.trigger('click');
    expect(mocks.togglePlay).toHaveBeenCalledOnce();
    expect(mocks.playQueue).toHaveBeenCalledOnce();
  });

  it('keeps the music when the artist has no songs', async () => {
    topSongs = [];
    const wrapper = await mountRecap();
    await wrapper.find('.recap-tile--round button').trigger('click');
    await flushPromises();
    expect(mocks.playQueue).not.toHaveBeenCalled();
    expect(usePlayerStore().playbackContext).toBeNull();
  });

  it('plays the song of the week', async () => {
    const wrapper = await mountRecap();
    await wrapper.find('.recap-tile--whole button').trigger('click');
    expect(mocks.playQueue).toHaveBeenCalledWith([expect.objectContaining({ videoId: 'top' })], 0);
  });
});
