import { mountSuspended } from '@nuxt/test-utils/runtime';
import { beforeEach, describe, expect, it } from 'vitest';

import { useLayoutStore } from '@/features/core/stores/useLayoutStore';
import { usePlaylistsStore } from '@/features/playlists/stores/usePlaylistsStore';

import type { PlaylistSummary } from '@/features/playlists/types/playlists.types';

import LibraryView from '@/features/library/components/LibraryView.vue';

function createPlaylist(id: string, name: string): PlaylistSummary {
  return { id, name, trackCount: 3, trackIds: [] } as unknown as PlaylistSummary;
}

describe('LibraryView', () => {
  beforeEach(() => {
    const store = usePlaylistsStore();
    store.isLoading = false;
    store.playlists = [createPlaylist('p1', 'Own list')];
    store.sharedPlaylists = [createPlaylist('p2', 'Shared list')];
  });

  it('shows own and shared playlists, and narrows them by filter', async () => {
    const wrapper = await mountSuspended(LibraryView);
    expect(wrapper.text()).toContain('Own list');
    expect(wrapper.text()).toContain('Shared list');

    await wrapper.findAll('button.library__chip')[2]?.trigger('click');
    expect(wrapper.text()).not.toContain('Own list');
    expect(wrapper.text()).toContain('Shared list');
  });

  it('opens the create and import dialogs', async () => {
    const layoutStore = useLayoutStore();
    const wrapper = await mountSuspended(LibraryView);
    const [importButton, createButton] = wrapper.findAll('.library__action');
    await importButton?.trigger('click');
    await createButton?.trigger('click');
    expect(layoutStore.isImportPlaylistOpen).toBe(true);
    expect(layoutStore.isCreatePlaylistOpen).toBe(true);
  });
});
