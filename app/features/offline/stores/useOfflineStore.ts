import { downloadStream } from '@/features/player/utils/streamDownload';

import {
  saveTrack,
  getTrackBlob,
  getAllMetas,
  deleteTrack,
  clearAllTracks
} from '../composables/useOfflineDb';
import type { OfflineTrack, DownloadStatus } from '../types/offline.types';
import type { Track } from '@/features/player/types/player.types';

const MAX_OBJECT_URL_CACHE_SIZE = 4;

export const useOfflineStore = defineStore('offline', () => {
  const downloadedTracks = ref<OfflineTrack[]>([]);
  const downloadedIds = ref<Set<string>>(new Set());
  const downloadStatuses = ref<Record<string, DownloadStatus>>({});
  const downloadProgress = ref<Record<string, number>>({});
  const objectUrlCache = new Map<string, string>();
  const storageQuotaBytes = ref(0);
  const isSupported = ref(false);
  let readyPromise: Promise<void> | null = null;

  const totalSizeBytes = computed(() =>
    downloadedTracks.value.reduce((acc, t) => acc + t.sizeBytes, 0)
  );

  async function init(): Promise<void> {
    if (!import.meta.client) return;
    try {
      const metas = await getAllMetas();
      downloadedTracks.value = metas;
      downloadedIds.value = new Set(metas.map((m) => m.videoId));
      isSupported.value = true;

      if (navigator.storage && navigator.storage.estimate) {
        const estimate = await navigator.storage.estimate();
        if (estimate.quota) {
          storageQuotaBytes.value = estimate.quota;
        }
      }
    } catch (e) {
      console.warn('Failed to initialize offline store:', e);
    }
  }

  function ensureReady(): Promise<void> {
    readyPromise ??= init();
    return readyPromise;
  }

  function isTrackDownloaded(videoId: string): boolean {
    return downloadedIds.value.has(videoId);
  }

  function getStatus(videoId: string): DownloadStatus {
    return downloadStatuses.value[videoId] ?? 'idle';
  }

  function getProgress(videoId: string): number {
    return downloadProgress.value[videoId] ?? 0;
  }

  async function getObjectUrl(videoId: string): Promise<string | undefined> {
    const existing = objectUrlCache.get(videoId);
    if (existing) {
      objectUrlCache.delete(videoId);
      objectUrlCache.set(videoId, existing);
      return existing;
    }
    try {
      const blob = await getTrackBlob(videoId);
      if (!blob) return undefined;
      const url = URL.createObjectURL(blob);
      if (objectUrlCache.size >= MAX_OBJECT_URL_CACHE_SIZE) {
        const oldestKey = objectUrlCache.keys().next().value;
        if (oldestKey !== undefined) {
          const oldestUrl = objectUrlCache.get(oldestKey);
          objectUrlCache.delete(oldestKey);
          if (oldestUrl) {
            URL.revokeObjectURL(oldestUrl);
          }
        }
      }
      objectUrlCache.set(videoId, url);
      return url;
    } catch (e) {
      console.warn('Failed to get track blob:', e);
      return undefined;
    }
  }

  async function downloadTrack(track: Track): Promise<void> {
    if (downloadStatuses.value[track.videoId] === 'downloading') return;

    downloadStatuses.value[track.videoId] = 'downloading';
    downloadProgress.value[track.videoId] = 0;

    try {
      const blob = await downloadStream(track, (progress) => {
        downloadProgress.value[track.videoId] = progress;
      });

      const meta: OfflineTrack = {
        videoId: track.videoId,
        title: track.title,
        artist: track.artist,
        thumbnailUrl: track.thumbnailUrl,
        durationSeconds: track.durationSeconds,
        downloadedAt: new Date().toISOString(),
        sizeBytes: blob.size
      };

      try {
        await saveTrack(meta, blob);
        downloadedTracks.value = [
          ...downloadedTracks.value.filter((t) => t.videoId !== track.videoId),
          meta
        ];
        downloadedIds.value.add(track.videoId);
        downloadStatuses.value[track.videoId] = 'done';
      } catch (e) {
        console.warn('Failed to save track:', e);
        downloadStatuses.value[track.videoId] = 'error';
        return;
      }

      if (objectUrlCache.has(track.videoId)) {
        URL.revokeObjectURL(objectUrlCache.get(track.videoId) ?? '');
        objectUrlCache.delete(track.videoId);
      }

      downloadProgress.value[track.videoId] = 100;
    } catch {
      downloadStatuses.value[track.videoId] = 'error';
    }
  }

  async function removeTrack(videoId: string): Promise<void> {
    try {
      await deleteTrack(videoId);
    } catch (e) {
      console.warn('Failed to delete track from DB:', e);
    }
    downloadedTracks.value = downloadedTracks.value.filter((t) => t.videoId !== videoId);
    downloadedIds.value.delete(videoId);
    downloadStatuses.value = Object.fromEntries(
      Object.entries(downloadStatuses.value).filter(([k]) => k !== videoId)
    ) as Record<string, DownloadStatus>;
    downloadProgress.value = Object.fromEntries(
      Object.entries(downloadProgress.value).filter(([k]) => k !== videoId)
    ) as Record<string, number>;
    if (objectUrlCache.has(videoId)) {
      URL.revokeObjectURL(objectUrlCache.get(videoId) ?? '');
      objectUrlCache.delete(videoId);
    }
  }

  async function removeAll(): Promise<void> {
    try {
      await clearAllTracks();
    } catch (e) {
      console.warn('Failed to clear all tracks from DB:', e);
    }
    for (const url of objectUrlCache.values()) {
      URL.revokeObjectURL(url);
    }
    objectUrlCache.clear();
    downloadedTracks.value = [];
    downloadedIds.value.clear();
    downloadStatuses.value = {};
    downloadProgress.value = {};
  }

  return {
    downloadedTracks,
    downloadedIds,
    downloadStatuses,
    downloadProgress,
    totalSizeBytes,
    isSupported,
    init,
    ensureReady,
    isTrackDownloaded,
    getStatus,
    getProgress,
    getObjectUrl,
    downloadTrack,
    removeTrack,
    removeAll,
    storageQuotaBytes
  };
});
