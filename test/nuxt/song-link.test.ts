import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import SongLink from '@/components/shared/SongLink.vue';

describe('SongLink', () => {
  it('stays inside the app and searches for the song', async () => {
    const wrapper = await mountSuspended(SongLink, {
      props: { track: { title: 'Duality', artist: 'Slipknot, Guest' } }
    });
    const link = wrapper.find('a');
    const url = new URL(link.attributes('href')!, 'http://localhost');
    expect(url.pathname).toBe('/search');
    expect(url.searchParams.get('q')).toBe('Slipknot Duality');
    expect(link.attributes('target')).toBeUndefined();
    expect(link.text()).toBe('Duality');
  });
});
