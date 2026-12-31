import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Track } from '@/features/player/types/player.types';

import DownloadAllButton from '@/features/offline/components/DownloadAllButton.vue';

const { network, danger } = vi.hoisted(() => ({
  network: { offline: false },
  danger: vi.fn()
}));

mockNuxtImport('useNetworkStatus', () => () => ({ isOffline: ref(network.offline) }));
mockNuxtImport('useToast', () => () => ({ danger }));

const tracks: Track[] = ['v1', 'v2', 'v3'].map((videoId) => ({
  videoId,
  title: videoId,
  artist: 'Artist',
  thumbnailUrl: '',
  durationSeconds: 100
}));

describe('DownloadAllButton.vue', () => {
  beforeEach(() => {
    network.offline = false;
    danger.mockReset();
    const store = useOfflineStore();
    vi.spyOn(store, 'ensureReady').mockResolvedValue();
    store.isSupported = true;
    store.downloadedIds = new Set(['v1']);
    store.downloadStatuses = {};
  });

  it('downloads only the missing songs and reports the failed ones', async () => {
    const store = useOfflineStore();
    const download = vi.spyOn(store, 'downloadTrack').mockImplementation(async (track) => {
      if (track.videoId === 'v3') store.downloadStatuses.v3 = 'error';
    });
    const wrapper = await mountSuspended(DownloadAllButton, { props: { tracks, label: 'Album' } });
    await wrapper.find('button').trigger('click');
    await vi.waitFor(() => expect(danger).toHaveBeenCalledTimes(1));
    expect(download.mock.calls.map(([track]) => track.videoId)).toEqual(['v2', 'v3']);
  });

  it('does nothing when every song is already saved', async () => {
    const store = useOfflineStore();
    store.downloadedIds = new Set(['v1', 'v2', 'v3']);
    const download = vi.spyOn(store, 'downloadTrack').mockResolvedValue();
    const wrapper = await mountSuspended(DownloadAllButton, { props: { tracks, label: 'Album' } });
    await wrapper.find('button').trigger('click');
    expect(wrapper.find('.download-all__action-btn--done').exists()).toBe(true);
    expect(download).not.toHaveBeenCalled();
  });

  it('is hidden without a connection', async () => {
    network.offline = true;
    const wrapper = await mountSuspended(DownloadAllButton, { props: { tracks, label: 'Album' } });
    expect(wrapper.find('button').exists()).toBe(false);
  });
});
