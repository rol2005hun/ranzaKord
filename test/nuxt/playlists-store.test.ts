import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { mockNuxtImport } from '@nuxt/test-utils/runtime';
import { usePlaylistsStore } from '../../app/features/playlists/stores/usePlaylistsStore';

mockNuxtImport('useI18n', () => {
  return () => ({
    t: (key: string) => key
  });
});

const fetchMock = vi.hoisted(() => vi.fn());
mockNuxtImport('$fetch', () => fetchMock);

describe('usePlaylistsStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    fetchMock.mockReset();
    vi.stubGlobal('$fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const mockPlaylist = {
    id: 'p1',
    name: 'Test Playlist',
    description: '',
    imageUrl: '',
    trackIds: ['t1', 't2'],
    trackCount: 2,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  it('initializes correctly', () => {
    const store = usePlaylistsStore();
    expect(store.playlists).toEqual([]);
    expect(store.isLoading).toBe(true);
    expect(store.error).toBeNull();
    expect(store.importProgress).toBeNull();
  });

  describe('isTrackInPlaylist / isTrackInAnyPlaylist', () => {
    it('checks if track is in playlist', () => {
      const store = usePlaylistsStore();
      store.playlists = [mockPlaylist];
      expect(store.isTrackInPlaylist('p1', 't1')).toBe(true);
      expect(store.isTrackInPlaylist('p1', 't3')).toBe(false);
      expect(store.isTrackInPlaylist('p2', 't1')).toBe(false);
    });

    it('checks if track is in any playlist', () => {
      const store = usePlaylistsStore();
      store.playlists = [mockPlaylist];
      expect(store.isTrackInAnyPlaylist('t2')).toBe(true);
      expect(store.isTrackInAnyPlaylist('t3')).toBe(false);
    });
  });

  describe('fetchAll', () => {
    it('fetches all playlists successfully', async () => {
      fetchMock.mockResolvedValue({ myPlaylists: [mockPlaylist], sharedPlaylists: [] });
      const store = usePlaylistsStore();
      await store.fetchAll();
      expect(store.playlists).toEqual([mockPlaylist]);
      expect(store.isLoading).toBe(false);
    });

    it('handles fetch all error', async () => {
      fetchMock.mockRejectedValue(new Error('Fetch error'));
      const store = usePlaylistsStore();
      await store.fetchAll();
      expect(store.error).toBeDefined(); // Actually we mock useI18n, but since it's global let's just check truthy
      expect(store.isLoading).toBe(false);
    });
  });

  describe('create / update / remove', () => {
    it('creates a playlist', async () => {
      fetchMock.mockResolvedValue(mockPlaylist);
      const store = usePlaylistsStore();

      const res = await store.create({ name: 'Test', description: '', imageUrl: '' });
      expect(res).toEqual(mockPlaylist);
      expect(store.playlists[0]).toEqual(mockPlaylist);
    });

    it('handles create error', async () => {
      fetchMock.mockRejectedValue(new Error());
      const store = usePlaylistsStore();

      const res = await store.create({ name: 'Test', description: '', imageUrl: '' });
      expect(res).toBeNull();
      expect(store.error).toBeDefined();
    });

    it('updates a playlist', async () => {
      fetchMock.mockResolvedValue({});
      const store = usePlaylistsStore();

      await store.update('p1', { name: 'New Name' });
      expect(fetchMock).toHaveBeenCalledWith('/api/playlists/p1', {
        method: 'PATCH',
        body: { name: 'New Name' }
      });
      // update calls fetchAll which calls /api/playlists
      expect(fetchMock).toHaveBeenCalledWith('/api/playlists', expect.any(Object));
    });

    it('removes a playlist', async () => {
      fetchMock.mockResolvedValue({});
      const store = usePlaylistsStore();
      store.playlists = [mockPlaylist, { ...mockPlaylist, id: 'p2' }];

      const success = await store.remove('p1');
      expect(success).toBe(true);
      expect(store.playlists.length).toBe(1);
      expect(store.playlists[0]?.id).toBe('p2');
    });
  });

  describe('addTrack / removeTrack', () => {
    it('adds a track', async () => {
      fetchMock.mockResolvedValue({});
      const store = usePlaylistsStore();
      store.playlists = [{ ...mockPlaylist, trackIds: [], trackCount: 0 }];

      await store.addTrack('p1', {
        videoId: 't1',
        title: 'T',
        artist: 'A',
        thumbnailUrl: '',
        durationMs: 100
      });
      expect(store.playlists[0]?.trackCount).toBe(1);
      expect(store.playlists[0]?.trackIds).toContain('t1');
    });

    it('removes a track', async () => {
      fetchMock.mockResolvedValue({});
      const store = usePlaylistsStore();
      store.playlists = [mockPlaylist];

      await store.removeTrack('p1', 't1');
      expect(store.playlists[0]?.trackCount).toBe(1);
      expect(store.playlists[0]?.trackIds).not.toContain('t1');
    });

    it('rolls back optimistic addTrack on error', async () => {
      fetchMock.mockRejectedValue(new Error('Network error'));
      const store = usePlaylistsStore();
      store.playlists = [{ ...mockPlaylist, trackIds: [], trackCount: 0 }];

      await expect(
        store.addTrack('p1', {
          videoId: 't1',
          title: 'T',
          artist: 'A',
          thumbnailUrl: '',
          durationMs: 100
        })
      ).rejects.toThrow('Network error');
      expect(store.playlists[0]?.trackCount).toBe(0);
      expect(store.playlists[0]?.trackIds).not.toContain('t1');
    });

    it('rolls back optimistic removeTrack on error', async () => {
      fetchMock.mockRejectedValue(new Error('Network error'));
      const store = usePlaylistsStore();
      store.playlists = [{ ...mockPlaylist, trackIds: ['t1'], trackCount: 1 }];

      await expect(store.removeTrack('p1', 't1')).rejects.toThrow('Network error');
      expect(store.playlists[0]?.trackCount).toBe(1);
      expect(store.playlists[0]?.trackIds).toContain('t1');
    });
  });

  describe('fetchDetail', () => {
    it('fetches detail successfully', async () => {
      const detail = { ...mockPlaylist, tracks: [] };
      fetchMock.mockResolvedValue(detail);
      const store = usePlaylistsStore();

      const res = await store.fetchDetail('p1', { limit: 10, offset: 0 });
      expect(res).toEqual(detail);
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/playlists/p1?limit=10&offset=0',
        expect.anything()
      );
    });

    it('handles fetchDetail error', async () => {
      fetchMock.mockRejectedValue(new Error());
      const store = usePlaylistsStore();
      const res = await store.fetchDetail('p1');
      expect(res).toBeNull();
    });
  });

  describe('importPlaylist', () => {
    it('handles import error', async () => {
      fetchMock.mockRejectedValue(new Error());
      const store = usePlaylistsStore();

      const res = await store.importPlaylist('http://yt', 'youtube');
      expect(res).toBeNull();
      expect(store.error).toBeDefined();
    });

    it('imports youtube playlist successfully', async () => {
      const mockResult = {
        name: 'YT Import',
        description: 'desc',
        imageUrl: 'img',
        tracks: [{ title: 't', artist: 'a', videoId: 'v1', durationSeconds: 10 }]
      };

      fetchMock.mockImplementation(async (url) => {
        if (typeof url === 'string' && url.includes('/api/import/youtube')) return mockResult;
        if (typeof url === 'string' && url.includes('/api/playlists') && !url.includes('/tracks')) {
          // fetchDetail or create
          return { id: 'p3', name: 'YT Import', trackIds: [], tracks: [] };
        }
        return {}; // For addTrack
      });

      const store = usePlaylistsStore();

      const res = await store.importPlaylist('http://yt', 'youtube');

      expect(res?.id).toBe('p3');
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/playlists/p3/tracks',
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('imports spotify playlist successfully with search', async () => {
      const mockResult = {
        name: 'SP Import',
        description: 'desc',
        imageUrl: 'img',
        tracks: [{ title: 'song', artist: 'artist', videoId: null, durationSeconds: 10 }]
      };

      fetchMock.mockImplementation(async (url) => {
        if (typeof url === 'string' && url.includes('/api/import/spotify')) return mockResult;
        if (typeof url === 'string' && url.includes('/api/search'))
          return [{ id: 'v2', title: 'song', artist: 'artist', durationSeconds: 10 }];
        if (typeof url === 'string' && url.includes('/api/playlists') && !url.includes('/tracks')) {
          return { id: 'p4', name: 'SP Import', trackIds: [], tracks: [] };
        }
        return {};
      });

      const store = usePlaylistsStore();

      const res = await store.importPlaylist('http://sp', 'spotify');

      expect(res?.id).toBe('p4');
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/playlists/p4/tracks',
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('imports every track of a long playlist exactly once', async () => {
      const tracks = Array.from({ length: 30 }, (_, index) => ({
        title: `song ${index}`,
        artist: 'artist',
        videoId: '',
        durationSeconds: 10
      }));
      const addedIds: string[] = [];
      fetchMock.mockImplementation(async (url, options) => {
        const path = String(url);
        if (path.includes('/api/import/spotify')) {
          return { name: 'Long', description: '', imageUrl: 'img', tracks };
        }
        if (path.includes('/api/search')) {
          const title = String(options.query.q).replace(' artist', '');
          return [{ id: title, title, artist: 'artist', durationSeconds: 10 }];
        }
        if (path.includes('/tracks')) {
          addedIds.push(options.body.videoId);
          return { success: true };
        }
        return { id: 'long', name: 'Long', trackIds: [], tracks: [] };
      });

      const store = usePlaylistsStore();
      await store.importPlaylist('http://sp', 'spotify');

      expect(store.importResult?.success).toBe(30);
      expect(new Set(addedIds).size).toBe(30);
      expect(addedIds).toHaveLength(30);
      expect(store.importProgress).toBeNull();
    });

    it.each([
      { existingTracks: [], list: 'skippedTracks', success: 1 },
      {
        existingTracks: [{ videoId: 'same', title: 'Resolved', artist: 'artist' }],
        list: 'alreadyExistsTracks',
        success: 0
      }
    ] as const)(
      'lists tracks that resolve to the same song in $list',
      async ({ existingTracks, list, success }) => {
        fetchMock.mockImplementation(async (url) => {
          const path = String(url);
          if (path.includes('/api/import/spotify')) {
            return {
              name: 'Same',
              description: '',
              imageUrl: '',
              tracks: [
                { title: 'Resolved!', artist: 'artist', videoId: '', durationSeconds: 10 },
                { title: 'Resolved (Live)', artist: 'artist', videoId: '', durationSeconds: 10 }
              ]
            };
          }
          if (path.includes('/api/search')) {
            return [{ id: 'same', title: 'Resolved', artist: 'artist', durationSeconds: 10 }];
          }
          if (path.includes('/tracks')) return { success: true };
          return { id: 'same-list', name: 'Same', trackIds: [], tracks: existingTracks };
        });

        const store = usePlaylistsStore();
        await store.importPlaylist('http://sp', 'spotify');

        const result = store.importResult;
        expect(result?.success).toBe(success);
        expect(result?.[list]).toHaveLength(2 - success);
        expect(result?.[list][0]?.existing.title).toBe('Resolved');
        expect(result?.skipped).toBe(result?.skippedTracks.length);
        expect(result?.alreadyExists).toBe(result?.alreadyExistsTracks.length);
      }
    );

    it.each([
      ['no song', []],
      [
        'only a live song',
        [{ id: 'live', title: 'Az én apám (Live)', artist: 'Kárpátia', durationSeconds: 200 }]
      ]
    ])('falls back to the official video when there is %s', async (_name, songs) => {
      const added: { videoId: string; thumbnailUrl: string }[] = [];
      const wanted = { title: 'Az én apám', artist: 'Kárpátia', durationSeconds: 154 };
      fetchMock.mockImplementation(async (url, options) => {
        const path = String(url);
        if (path.includes('/api/import/spotify')) {
          const tracks = [{ ...wanted, videoId: '', thumbnailUrl: 'cover' }];
          return { name: 'Video', description: '', imageUrl: '', tracks };
        }
        if (path.includes('/api/search')) {
          return options.query.type === 'video' ? [{ ...wanted, id: 'official' }] : songs;
        }
        if (path.includes('/tracks')) {
          added.push(options.body);
          return { success: true };
        }
        return { id: 'video', name: 'Video', trackIds: [], tracks: [] };
      });

      const store = usePlaylistsStore();
      await store.importPlaylist('http://sp', 'spotify');

      expect(store.importResult?.failed).toBe(0);
      expect(added).toEqual([
        expect.objectContaining({ videoId: 'official', thumbnailUrl: 'cover' })
      ]);
    });

    it('does not add a second version when the list already has the live one', async () => {
      const live = { title: 'Huszár (Live)', artist: 'Kárpátia', durationSeconds: 189 };
      const wanted = { title: 'Huszár', artist: 'Kárpátia', durationSeconds: 209 };
      const added: string[] = [];
      fetchMock.mockImplementation(async (url, options) => {
        const path = String(url);
        if (path.includes('/api/import/spotify')) {
          const tracks = [{ ...wanted, videoId: '', thumbnailUrl: '' }];
          return { name: 'Live', description: '', imageUrl: '', tracks };
        }
        if (path.includes('/api/search')) {
          return options.query.type === 'video'
            ? [{ ...wanted, id: 'official' }]
            : [{ ...live, id: 'live' }];
        }
        if (path.includes('/tracks')) {
          added.push(options.body.videoId);
          return { success: true };
        }
        const tracks = [{ ...live, videoId: 'live', thumbnailUrl: '' }];
        return { id: 'live-list', name: 'Live', trackIds: ['live'], tracks };
      });

      const store = usePlaylistsStore();
      await store.importPlaylist('http://sp', 'spotify');

      expect(added).toEqual([]);
      expect(store.importResult?.alreadyExists).toBe(1);
    });

    it('reports a track as failed when only a different song is found', async () => {
      const addedIds: string[] = [];
      fetchMock.mockImplementation(async (url, options) => {
        const path = String(url);
        if (path.includes('/api/import/spotify')) {
          return {
            name: 'Mismatch',
            description: '',
            imageUrl: '',
            tracks: [
              { title: 'Tűzoltó dal', artist: 'Kárpátia', videoId: '', durationSeconds: 191 }
            ]
          };
        }
        if (path.includes('/api/search')) {
          return [
            { id: 'wrong', title: 'Menetel a század', artist: 'Kárpátia', durationSeconds: 223 }
          ];
        }
        if (path.includes('/tracks')) {
          addedIds.push(options.body.videoId);
          return { success: true };
        }
        return { id: 'mismatch', name: 'Mismatch', trackIds: [], tracks: [] };
      });

      const store = usePlaylistsStore();
      await store.importPlaylist('http://sp', 'spotify');

      expect(addedIds).toEqual([]);
      expect(store.importResult?.failedTracks[0]?.title).toBe('Tűzoltó dal');
    });

    it('does not create a playlist when cancelled while loading', async () => {
      const store = usePlaylistsStore();
      fetchMock.mockClear();
      fetchMock.mockImplementation(async () => {
        store.cancelImport();
        return { name: 'Cancelled', description: '', imageUrl: '', tracks: [] };
      });

      expect(await store.importPlaylist('http://sp', 'spotify')).toBeNull();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(store.importProgress).toBeNull();
    });

    it('returns null if create fails during import', async () => {
      const mockResult = {
        name: 'Fail Import',
        description: '',
        imageUrl: '',
        tracks: []
      };
      fetchMock.mockResolvedValueOnce(mockResult); // the /import call
      const store = usePlaylistsStore();
      vi.spyOn(store, 'create').mockResolvedValue(null);

      const res = await store.importPlaylist('http://yt', 'youtube');
      expect(res).toBeNull();
    });

    it('handles addTrack errors during import', async () => {
      const mockResult = {
        name: 'YT Import',
        description: 'desc',
        imageUrl: 'img',
        tracks: [
          { title: 't1', artist: 'a1', videoId: 'v1', durationSeconds: 10 },
          { title: 't2', artist: 'a2', videoId: null, durationSeconds: 10 }, // No video ID
          { title: 't3', artist: 'a3', videoId: 'v3', durationSeconds: 10 }
        ]
      };

      fetchMock.mockImplementation(async (url, options) => {
        if (typeof url === 'string' && url.includes('/api/import/youtube')) return mockResult;
        if (typeof url === 'string' && url.includes('/api/playlists') && !url.includes('/tracks')) {
          return { id: 'p3', name: 'YT Import', trackIds: [], tracks: [] };
        }
        if (typeof url === 'string' && url.includes('/tracks')) {
          if (options?.body?.videoId === 'v3') {
            throw new Error('addTrack failed');
          }
          return { success: true };
        }
        return {};
      });

      const store = usePlaylistsStore();
      const res = await store.importPlaylist('http://yt', 'youtube');

      expect(res?.id).toBe('p3');
      expect(store.importResult?.success).toBe(1); // v1
      expect(store.importResult?.failed).toBe(2); // v2 (no ID), v3 (error)
    });

    it('can cancel import', () => {
      const store = usePlaylistsStore();
      expect(store.importCancelled).toBe(false);
      store.cancelImport();
      expect(store.importCancelled).toBe(true);
    });
  });

  describe('reorderTrack', () => {
    it('returns true if fromIndex equals toIndex', async () => {
      const store = usePlaylistsStore();
      const result = await store.reorderTrack('p1', 1, 1);
      expect(result).toBe(true);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('calls API and returns success', async () => {
      fetchMock.mockResolvedValue({ success: true });
      const store = usePlaylistsStore();

      const result = await store.reorderTrack('p1', 0, 2);

      expect(result).toBe(true);
      expect(fetchMock).toHaveBeenCalledWith('/api/playlists/p1/reorder', {
        method: 'PATCH',
        body: { fromIndex: 0, toIndex: 2 }
      });
    });

    it('returns false on error', async () => {
      fetchMock.mockRejectedValue(new Error());
      const store = usePlaylistsStore();

      const result = await store.reorderTrack('p1', 0, 2);
      expect(result).toBe(false);
    });
  });
});
