import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useOfflineStore } from '@/features/offline/stores/useOfflineStore';

import type { Track } from '@/features/player/types/player.types';

import DownloadButton from '@/features/offline/components/DownloadButton.vue';

const { network } = vi.hoisted(() => ({ network: { offline: false } }));

mockNuxtImport('useNetworkStatus', () => () => ({ isOffline: ref(network.offline) }));

const track: Track = {
  videoId: 'v1',
  title: 'Song',
  artist: 'Artist',
  thumbnailUrl: '',
  durationSeconds: 100
};

async function isButtonShown(): Promise<boolean> {
  const wrapper = await mountSuspended(DownloadButton, { props: { track } });
  return wrapper.find('.download-btn').exists();
}

describe('DownloadButton.vue', () => {
  beforeEach(() => {
    network.offline = false;
    const store = useOfflineStore();
    vi.spyOn(store, 'ensureReady').mockResolvedValue();
    store.isSupported = true;
    store.downloadedIds = new Set();
  });

  it('is shown when the track can be saved', async () => {
    expect(await isButtonShown()).toBe(true);
  });

  it('is hidden when the browser cannot store tracks', async () => {
    useOfflineStore().isSupported = false;
    expect(await isButtonShown()).toBe(false);
  });

  it('is hidden without a connection unless the track is already saved', async () => {
    network.offline = true;
    expect(await isButtonShown()).toBe(false);
    useOfflineStore().downloadedIds = new Set(['v1']);
    expect(await isButtonShown()).toBe(true);
  });
});
