import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';

import { useAuthStore } from '../../app/features/auth/stores/useAuthStore';
import { useStreamStatsStore } from '../../app/features/streamStats/stores/useStreamStatsStore';
import { useStreamStats } from '../../app/features/streamStats/composables/useStreamStats';

import type { StreamStatsResponse } from '../../app/features/streamStats/types/streamStats.types';

describe('streamStats', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('useAuthStore isDeveloper', () => {
    it('returns false when user is null or has standard role', () => {
      const auth = useAuthStore();
      expect(auth.isDeveloper).toBe(false);

      auth.setUser({
        sub: '1',
        name: 'User',
        email: 'user@example.com',
        picture: '',
        hasAccess: true,
        roles: ['user']
      });
      expect(auth.isDeveloper).toBe(false);
    });

    it('returns true when user has developer role', () => {
      const auth = useAuthStore();
      auth.setUser({
        sub: '2',
        name: 'Developer',
        email: 'dev@example.com',
        picture: '',
        hasAccess: true,
        roles: ['user', 'developer']
      });
      expect(auth.isDeveloper).toBe(true);
    });

    it('returns true when user has ranzaKreator or admin role', () => {
      const auth = useAuthStore();
      auth.setUser({
        sub: '3',
        name: 'Kreator',
        email: 'kreator@example.com',
        picture: '',
        hasAccess: true,
        roles: ['ranzaKreator']
      });
      expect(auth.isDeveloper).toBe(true);
    });
  });

  describe('useStreamStatsStore', () => {
    it('initializes with default empty state', () => {
      const store = useStreamStatsStore();
      expect(store.data).toBeNull();
      expect(store.totalRequests).toBe(0);
      expect(store.cacheHitRate).toBe(0);
      expect(store.avgResolutionTime).toBe(0);
      expect(store.fastestClient).toBeNull();
      expect(store.currentPage).toBe(1);
      expect(store.itemsPerPage).toBe(25);
      expect(store.pagination.page).toBe(1);
      expect(store.pagination.limit).toBe(25);
      expect(store.pagination.total).toBe(0);
      expect(store.pagination.totalPages).toBe(1);
    });

    it('calculates pagination correctly from store data', () => {
      const store = useStreamStatsStore();
      store.data = {
        totalCount: 55,
        clientAverages: [],
        statusCounts: [],
        recentLogs: [],
        pagination: {
          page: 2,
          limit: 25,
          total: 55,
          totalPages: 3
        }
      };

      expect(store.pagination.page).toBe(2);
      expect(store.pagination.limit).toBe(25);
      expect(store.pagination.total).toBe(55);
      expect(store.pagination.totalPages).toBe(3);
    });

    it('calculates derived metrics correctly', () => {
      const store = useStreamStatsStore();
      const mockData: StreamStatsResponse = {
        totalCount: 10,
        clientAverages: [
          {
            _id: 'ANDROID_VR',
            count: 3,
            avgDurationMs: 400,
            minDurationMs: 300,
            maxDurationMs: 500
          },
          {
            _id: 'VISIONOS',
            count: 2,
            avgDurationMs: 900,
            minDurationMs: 800,
            maxDurationMs: 1000
          }
        ],
        statusCounts: [
          { _id: 'hit', count: 5 },
          { _id: 'resolved', count: 5 }
        ],
        recentLogs: []
      };

      store.data = mockData;

      expect(store.totalRequests).toBe(10);
      expect(store.cacheHits).toBe(5);
      expect(store.cacheHitRate).toBe(50);
      expect(store.fastestClient).toBe('ANDROID_VR');
      expect(store.avgResolutionTime).toBe(600);
    });
  });

  describe('useStreamStats helpers', () => {
    it.each([
      ['hu', '4,1 MB', '1460 ms', '12 345 ms'],
      ['en', '4.1 MB', '1,460 ms', '12,345 ms']
    ])('formats sizes and durations in %s', async (locale, size, short, long) => {
      await useNuxtApp().$i18n.setLocale(locale as 'en' | 'hu');
      const { formatBytes, formatDuration } = useStreamStats();

      expect(formatBytes(undefined)).toBe('–');
      expect(formatBytes(1048576 * 4.1)).toBe(size);
      expect(formatDuration(1460).replace(/\s/g, ' ')).toBe(short);
      expect(formatDuration(12345).replace(/\s/g, ' ')).toBe(long);
    });
  });
});
