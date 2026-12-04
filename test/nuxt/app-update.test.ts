import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useAppUpdate } from '../../app/features/core/composables/useAppUpdate';
import { useUpdaterStore } from '../../app/features/updater/stores/useUpdaterStore';
import { check } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';

import { useRuntimeConfig } from '#imports';

import { mockNuxtImport } from '@nuxt/test-utils/runtime';

vi.mock('@tauri-apps/plugin-updater', () => ({
  check: vi.fn()
}));

vi.mock('@tauri-apps/plugin-process', () => ({
  relaunch: vi.fn()
}));

const fetchMock = vi.hoisted(() => vi.fn());
mockNuxtImport('$fetch', () => fetchMock);

describe('useAppUpdate', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useRuntimeConfig().public.appVersion = '0.1.0';
    vi.clearAllMocks();
    fetchMock.mockReset();

    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    vi.mocked(check).mockRejectedValue(new Error('no native updater'));

    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      configurable: true
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });

  describe('checkViaGithub', () => {
    it('sets update when newer version is found', async () => {
      fetchMock.mockResolvedValue([
        {
          tag_name: 'v0.2.0',
          name: 'Release 0.2.0',
          body: 'Changelog',
          published_at: '2024-01-01T00:00:00Z',
          assets: [{ name: 'app.exe', browser_download_url: 'http://test.exe', size: 1000 }]
        },
        {
          tag_name: 'v0.1.0',
          assets: []
        }
      ]);

      const { checkForUpdates } = useAppUpdate();
      await checkForUpdates();

      const store = useUpdaterStore();
      expect(store.info.available).toBe(true);
      expect(store.info.version).toBe('0.2.0');
      expect(store.info.externalDownloadUrl).toBe('http://test.exe');
      expect(store.info.isMandatory).toBe(true);
    });

    it('does not set update when no newer version', async () => {
      fetchMock.mockResolvedValue([
        {
          tag_name: 'v0.1.0',
          assets: []
        }
      ]);

      const { checkForUpdates } = useAppUpdate();
      await checkForUpdates();

      const store = useUpdaterStore();
      expect(store.info.available).toBe(false);
    });

    it('handles android APK updates', async () => {
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Android',
        configurable: true
      });

      fetchMock.mockResolvedValue([
        {
          tag_name: 'v0.1.1',
          name: 'Release 0.1.1',
          assets: [{ name: 'app.apk', browser_download_url: 'http://test.apk', size: 2000 }]
        }
      ]);

      const { checkForUpdates } = useAppUpdate();
      await checkForUpdates();

      const store = useUpdaterStore();
      expect(store.info.available).toBe(true);
      expect(store.info.version).toBe('0.1.1');
      expect(store.info.externalDownloadUrl).toBe('http://test.apk');
      expect(store.info.isMandatory).toBe(false);
    });

    it('ignores versions without proper assets', async () => {
      fetchMock.mockResolvedValue([
        {
          tag_name: 'v0.2.0',
          assets: [{ name: 'source.zip', size: 100 }]
        }
      ]);

      const { checkForUpdates } = useAppUpdate();
      await checkForUpdates();

      const store = useUpdaterStore();
      expect(store.info.available).toBe(false);
    });

    it('does not crash when no releases found', async () => {
      fetchMock.mockResolvedValue([]);

      const { checkForUpdates } = useAppUpdate();
      await checkForUpdates();

      const store = useUpdaterStore();
      expect(store.info.available).toBe(false);
    });
  });

  describe('native Tauri updater', () => {
    it('detects native update, downloads with progress, and relaunches', async () => {
      const downloadAndInstall = vi.fn(
        async (
          onEvent?: (
            event:
              | { event: 'Started'; data: { contentLength?: number } }
              | { event: 'Progress'; data: { chunkLength: number } }
              | { event: 'Finished' }
          ) => void
        ) => {
          onEvent?.({ event: 'Started', data: { contentLength: 1000 } });
          onEvent?.({ event: 'Progress', data: { chunkLength: 600 } });
          onEvent?.({ event: 'Progress', data: { chunkLength: 400 } });
          onEvent?.({ event: 'Finished' });
        }
      );

      vi.mocked(check).mockResolvedValue({
        version: '0.2.2-alpha.1',
        body: '### Added\n- Future theme',
        date: '2026-12-05T00:00:00Z',
        downloadAndInstall
      } as unknown as Awaited<ReturnType<typeof check>>);

      const { checkForUpdates, installUpdate } = useAppUpdate();
      await checkForUpdates();

      const store = useUpdaterStore();
      expect(store.info.available).toBe(true);
      expect(store.info.version).toBe('0.2.2-alpha.1');
      expect(store.info.externalDownloadUrl).toBeNull();
      expect(store.info.body).toContain('Future theme');

      await installUpdate();

      expect(downloadAndInstall).toHaveBeenCalledTimes(1);
      expect(store.info.total).toBe(1000);
      expect(store.info.progress).toBe(1000);
      expect(store.info.readyToInstall).toBe(true);
      expect(relaunch).toHaveBeenCalledTimes(1);
    });
  });
});
