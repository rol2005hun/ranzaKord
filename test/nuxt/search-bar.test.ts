import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SearchBar from '@/features/search/components/SearchBar.vue';

const { navigation } = vi.hoisted(() => ({
  navigation: { path: '/', query: {} as Record<string, string>, push: vi.fn(), replace: vi.fn() }
}));

mockNuxtImport('useRoute', () => () => navigation);
mockNuxtImport('useRouter', (original) => () => ({
  ...original(),
  push: navigation.push,
  replace: navigation.replace
}));

describe('SearchBar', () => {
  beforeEach(() => {
    navigation.path = '/';
    navigation.query = {};
    navigation.push.mockReset();
    navigation.replace.mockReset();
  });

  it('remembers the search on enter', async () => {
    const store = useSearchStore();
    store.clearRecentSearches();
    const wrapper = await mountSuspended(SearchBar);
    const input = wrapper.find('input');
    await input.setValue('despacito');
    await input.trigger('keydown', { key: 'Enter' });
    expect(store.recentSearches).toEqual(['despacito']);
  });

  it('opens the search page on enter from any other page', async () => {
    const wrapper = await mountSuspended(SearchBar);
    const input = wrapper.find('input');
    await input.setValue('daft punk');
    await input.trigger('keydown', { key: 'Enter' });
    expect(navigation.push).toHaveBeenCalledWith({ path: '/search', query: { q: 'daft punk' } });
  });

  it('updates the results directly on the search page', async () => {
    navigation.path = '/search';
    navigation.query = { type: 'song' };
    const wrapper = await mountSuspended(SearchBar);
    await wrapper.find('input').setValue('daft ');
    expect(navigation.replace).toHaveBeenCalledWith({
      path: '/search',
      query: { type: 'song', q: 'daft' }
    });
    expect(wrapper.find('.search-bar__dropdown').exists()).toBe(false);
  });
});
