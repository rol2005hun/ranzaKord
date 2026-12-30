import { mountSuspended } from '@nuxt/test-utils/runtime';
import { beforeEach, describe, expect, it } from 'vitest';

import type { ArtistInsight } from '@/features/player/types/artistInsights.types';

import FullscreenArtistInsights from '@/features/player/components/FullscreenArtistInsights.vue';

const first: ArtistInsight = {
  id: 'a1',
  name: 'First Artist',
  thumbnailUrl: '',
  description: 'Translated text',
  originalDescription: 'Original text',
  isTranslated: true,
  origin: 'HU',
  activeYears: '2015–',
  genres: ['pop', 'indie'],
  concerts: [
    {
      id: 'c1',
      title: 'Show',
      datetime: '2027-06-12T20:00:00',
      venueName: 'Park',
      city: 'Budapest',
      country: 'HU',
      url: 'https://example.com'
    }
  ],
  topSongs: [
    {
      id: 's1',
      type: 'song',
      title: 'Song',
      artist: 'First Artist',
      thumbnailUrl: '',
      durationSeconds: 125
    }
  ],
  albums: [],
  externalLinks: []
};
const second: ArtistInsight = {
  ...first,
  id: 'a2',
  name: 'Second Artist',
  description: undefined,
  isTranslated: false,
  concerts: [],
  topSongs: []
};

describe('FullscreenArtistInsights', () => {
  beforeEach(() => {
    usePlayerStore().currentTrack = {
      videoId: 's9',
      title: 'Current',
      artist: 'First Artist',
      thumbnailUrl: '',
      durationSeconds: 100
    };
  });

  it('shows the facts, the concerts and the songs of the artist', async () => {
    const wrapper = await mountSuspended(FullscreenArtistInsights, { props: { artists: [first] } });
    expect(wrapper.find('.artist-insights__facts').text()).toMatch(/Hungary.*2015.*Pop, indie\./);
    expect(wrapper.find('.artist-insights__day').text()).toBe('12');
    expect(wrapper.find('.artist-insights__song').text()).toContain('2:05');
    expect(wrapper.find('.artist-insights__artists').exists()).toBe(false);
  });

  it('switches between the translated and the original text', async () => {
    const wrapper = await mountSuspended(FullscreenArtistInsights, { props: { artists: [first] } });
    const text = (): string => wrapper.find('.artist-insights__biography').text();
    expect(text()).toBe('Translated text');
    await wrapper.find('.artist-insights__text-button').trigger('click');
    expect(text()).toBe('Original text');
  });

  it('switches artists and goes back to the player', async () => {
    const wrapper = await mountSuspended(FullscreenArtistInsights, {
      props: { artists: [first, second] }
    });
    await wrapper.findAll('.artist-insights__artist')[1]!.trigger('click');
    expect(wrapper.find('.artist-insights__name').text()).toBe('Second Artist');
    expect(wrapper.find('.artist-insights__empty').exists()).toBe(true);
    await wrapper.find('.artist-insights__now .artist-insights__icon-button').trigger('click');
    expect(wrapper.emitted('back')).toHaveLength(1);
  });
});
