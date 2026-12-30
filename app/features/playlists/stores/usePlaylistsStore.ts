import type {
  PlaylistSummary,
  PlaylistDetail,
  CreatePlaylistPayload,
  PlaylistDetailQuery,
  ImportResult,
  ImportSource,
  FailedTrack,
  SkippedTrackEntry,
  PlaylistTrack,
  PlaylistTrackArtist
} from '../types/playlists.types';
import type { Track } from '../../player/types/player.types';
import type { SearchResult, SearchResultType } from '@/features/search/types/search.types';
import { getDemoTrackDetail } from '@/utils/demoData';

export const usePlaylistsStore = defineStore('playlists', () => {
  const playlists = ref<PlaylistSummary[]>([]);
  const sharedPlaylists = ref<PlaylistSummary[]>([]);
  const isLoading = ref(true);
  const hasLoaded = ref(false);
  const error = ref<string | null>(null);
  const importProgress = ref<{ current: number; total: number } | null>(null);
  const importSource = ref<ImportSource | null>(null);
  const importCancelled = ref(false);
  const importResult = ref<ImportResult | null>(null);
  const importingUrl = ref<string | null>(null);
  const importingPlatform = ref<'youtube' | 'spotify' | null>(null);
  const nuxtApp = useNuxtApp();
  const t = nuxtApp.$i18n.t;

  const playlistTrackSetMap = computed(() => {
    const map = new Map<string, Set<string>>();
    for (const p of playlists.value) {
      map.set(p.id, new Set(p.trackIds));
    }
    for (const p of sharedPlaylists.value) {
      if (!map.has(p.id)) {
        map.set(p.id, new Set(p.trackIds));
      }
    }
    return map;
  });

  const allPlaylistTrackIdsSet = computed(() => {
    const set = new Set<string>();
    for (const p of playlists.value) {
      for (const id of p.trackIds) set.add(id);
    }
    for (const p of sharedPlaylists.value) {
      for (const id of p.trackIds) set.add(id);
    }
    return set;
  });

  function isTrackInPlaylist(playlistId: string, videoId: string): boolean {
    return playlistTrackSetMap.value.get(playlistId)?.has(videoId) ?? false;
  }

  function isTrackInAnyPlaylist(videoId: string): boolean {
    return allPlaylistTrackIdsSet.value.has(videoId);
  }

  function withAuthOptions<
    T extends {
      method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
      headers?: Record<string, string>;
      body?: unknown;
    }
  >(options: T): T {
    const auth = getAuthHeaders();
    if (Object.keys(auth).length === 0) return options;
    const existingHeaders = options.headers || {};
    return {
      ...options,
      headers: { ...existingHeaders, ...auth }
    };
  }

  async function fetchAll(force = false): Promise<void> {
    if (!force && hasLoaded.value) {
      isLoading.value = false;
      return;
    }
    isLoading.value = true;
    error.value = null;

    const authStore = useAuthStore();
    if (authStore.currentUser?.isDemo) {
      if (import.meta.client) {
        const stored = localStorage.getItem('ranzakord_demo_playlists');
        playlists.value = stored ? JSON.parse(stored) : [];
      } else {
        playlists.value = [];
      }
      sharedPlaylists.value = [];
      hasLoaded.value = true;
      isLoading.value = false;
      return;
    }

    try {
      const auth = getAuthHeaders();
      const fetchOptions: { headers?: Record<string, string> } =
        Object.keys(auth).length > 0 ? { headers: auth } : {};
      if (import.meta.server) {
        const headers = useRequestHeaders(['cookie']);
        if (headers.cookie) {
          fetchOptions.headers = { ...(fetchOptions.headers || {}), cookie: headers.cookie };
        }
      }
      const response = await $fetch<{
        myPlaylists: PlaylistSummary[];
        sharedPlaylists: PlaylistSummary[];
      }>(useApiUrl('/api/playlists'), fetchOptions);
      if (response && Array.isArray(response.myPlaylists)) {
        playlists.value = response.myPlaylists;
        sharedPlaylists.value = Array.isArray(response.sharedPlaylists)
          ? response.sharedPlaylists
          : [];
        hasLoaded.value = true;
      } else {
        error.value = t('playlists.errors.load');
      }
    } catch {
      error.value = t('playlists.errors.load');
    } finally {
      isLoading.value = false;
    }
  }

  async function create(payload: CreatePlaylistPayload): Promise<PlaylistSummary | null> {
    const authStore = useAuthStore();
    if (authStore.currentUser?.isDemo) {
      const created: PlaylistSummary = {
        id: `demo_${Date.now()}`,
        name: payload.name,
        description: payload.description || '',
        imageUrl: payload.imageUrl || '',
        trackCount: 0,
        trackIds: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      playlists.value.unshift(created);
      if (import.meta.client) {
        localStorage.setItem('ranzakord_demo_playlists', JSON.stringify(playlists.value));
      }
      return created;
    }

    try {
      const created = await $fetch<PlaylistSummary>(
        useApiUrl('/api/playlists'),
        withAuthOptions({
          method: 'POST',
          body: payload
        })
      );
      playlists.value.unshift(created);
      return created;
    } catch {
      error.value = t('playlists.errors.create');
      return null;
    }
  }

  async function update(id: string, payload: Partial<CreatePlaylistPayload>): Promise<void> {
    const authStore = useAuthStore();
    if (authStore.currentUser?.isDemo) {
      const p = playlists.value.find((x) => x.id === id);
      if (p) {
        if (payload.name !== undefined) p.name = payload.name;
        if (payload.description !== undefined) p.description = payload.description;
        if (payload.imageUrl !== undefined) p.imageUrl = payload.imageUrl;
        p.updatedAt = new Date().toISOString();
        if (import.meta.client) {
          localStorage.setItem('ranzakord_demo_playlists', JSON.stringify(playlists.value));
        }
      }
      return;
    }

    try {
      await $fetch(
        useApiUrl(`/api/playlists/${id}`),
        withAuthOptions({
          method: 'PATCH',
          body: payload
        })
      );
      await fetchAll(true);
    } catch {
      error.value = t('playlists.errors.update');
    }
  }

  async function remove(id: string): Promise<boolean> {
    const authStore = useAuthStore();
    if (authStore.currentUser?.isDemo) {
      playlists.value = playlists.value.filter((p) => p.id !== id);
      if (import.meta.client) {
        localStorage.setItem('ranzakord_demo_playlists', JSON.stringify(playlists.value));
      }
      return true;
    }

    try {
      await $fetch(
        useApiUrl(`/api/playlists/${id}`),
        withAuthOptions({
          method: 'DELETE'
        })
      );
      playlists.value = playlists.value.filter((p) => p.id !== id);
      return true;
    } catch {
      error.value = t('playlists.errors.delete');
      return false;
    }
  }

  async function addTrack(
    playlistId: string,
    track: {
      videoId: string;
      title: string;
      artist: string;
      artistId?: string;
      artists?: { name: string; channelId?: string }[];
      thumbnailUrl: string;
      durationMs: number;
    }
  ): Promise<void> {
    const authStore = useAuthStore();
    if (authStore.currentUser?.isDemo) {
      const playlist = playlists.value.find((p) => p.id === playlistId);
      if (playlist) {
        if (!playlist.trackIds.includes(track.videoId)) {
          playlist.trackIds.push(track.videoId);
          playlist.trackCount++;
          if (import.meta.client) {
            localStorage.setItem('ranzakord_demo_playlists', JSON.stringify(playlists.value));
            const storedTracks = localStorage.getItem('ranzakord_demo_tracks');
            const demoTracks: Record<string, Track> = storedTracks ? JSON.parse(storedTracks) : {};
            demoTracks[track.videoId] = {
              videoId: track.videoId,
              title: track.title,
              artist: track.artist,
              artists: track.artists || [{ name: track.artist }],
              thumbnailUrl: track.thumbnailUrl,
              durationSeconds: Math.floor(track.durationMs / 1000)
            };
            localStorage.setItem('ranzakord_demo_tracks', JSON.stringify(demoTracks));
          }
        }
      }
      return;
    }

    const playlist =
      playlists.value.find((p) => p.id === playlistId) ??
      sharedPlaylists.value.find((p) => p.id === playlistId);
    const wasAlreadyIn = playlist?.trackIds.includes(track.videoId) ?? false;
    if (playlist && !wasAlreadyIn) {
      playlist.trackCount++;
      playlist.trackIds.push(track.videoId);
    }

    try {
      await $fetch(
        useApiUrl(`/api/playlists/${playlistId}/tracks`),
        withAuthOptions({
          method: 'POST',
          body: track
        })
      );
    } catch (err) {
      if (playlist && !wasAlreadyIn) {
        playlist.trackCount = Math.max(0, playlist.trackCount - 1);
        playlist.trackIds = playlist.trackIds.filter((id) => id !== track.videoId);
      }
      throw err;
    }
  }

  async function removeTrack(playlistId: string, videoId: string): Promise<void> {
    const authStore = useAuthStore();
    if (authStore.currentUser?.isDemo) {
      const playlist = playlists.value.find((p) => p.id === playlistId);
      if (playlist) {
        playlist.trackCount = Math.max(0, playlist.trackCount - 1);
        playlist.trackIds = playlist.trackIds.filter((id) => id !== videoId);
        if (import.meta.client) {
          localStorage.setItem('ranzakord_demo_playlists', JSON.stringify(playlists.value));
        }
      }
      return;
    }

    const playlist =
      playlists.value.find((p) => p.id === playlistId) ??
      sharedPlaylists.value.find((p) => p.id === playlistId);
    const wasIn = playlist?.trackIds.includes(videoId) ?? false;
    if (playlist && wasIn) {
      playlist.trackCount = Math.max(0, playlist.trackCount - 1);
      playlist.trackIds = playlist.trackIds.filter((id) => id !== videoId);
    }

    try {
      await $fetch(
        useApiUrl(`/api/playlists/${playlistId}/tracks/${videoId}`),
        withAuthOptions({
          method: 'DELETE'
        })
      );
    } catch (err) {
      if (playlist && wasIn) {
        playlist.trackCount++;
        playlist.trackIds.push(videoId);
      }
      throw err;
    }
  }

  async function fetchDetail(
    id: string,
    query?: PlaylistDetailQuery
  ): Promise<PlaylistDetail | null> {
    const authStore = useAuthStore();
    if (authStore.currentUser?.isDemo) {
      if (!import.meta.client) return null;
      const playlist = playlists.value.find((p) => p.id === id);
      if (!playlist) return null;

      const storedTracks = localStorage.getItem('ranzakord_demo_tracks');
      const demoTracks: Record<string, Track> = storedTracks ? JSON.parse(storedTracks) : {};

      const tracks = playlist.trackIds
        .map((tid) => {
          const tr = demoTracks[tid] || getDemoTrackDetail(tid);
          if (!tr) return null;
          return {
            videoId: tid,
            title: tr.title,
            artist: tr.artist,
            artists: tr.artists as PlaylistTrackArtist[] | undefined,
            thumbnailUrl: tr.thumbnailUrl,
            durationMs: tr.durationSeconds * 1000,
            addedAt: new Date().toISOString()
          } as PlaylistTrack;
        })
        .filter((t): t is PlaylistTrack => t !== null);

      return {
        ...playlist,
        tracks
      };
    }

    try {
      const auth = getAuthHeaders();
      const fetchOptions: { headers?: Record<string, string> } =
        Object.keys(auth).length > 0 ? { headers: auth } : {};
      if (import.meta.server) {
        const headers = useRequestHeaders(['cookie']);
        if (headers.cookie) {
          fetchOptions.headers = { ...(fetchOptions.headers || {}), cookie: headers.cookie };
        }
      }

      const searchParams = new URLSearchParams();
      if (typeof query?.limit === 'number') {
        searchParams.set('limit', String(query.limit));
      }
      if (typeof query?.offset === 'number') {
        searchParams.set('offset', String(query.offset));
      }
      if (query?.sortBy) {
        searchParams.set('sortBy', query.sortBy);
      }
      if (query?.sortOrder) {
        searchParams.set('sortOrder', query.sortOrder);
      }
      if (query?.search) {
        searchParams.set('search', query.search);
      }

      const suffix = searchParams.toString() ? `?${searchParams.toString()}` : '';
      return await $fetch<PlaylistDetail>(useApiUrl(`/api/playlists/${id}${suffix}`), fetchOptions);
    } catch {
      return null;
    }
  }

  function splitArtistString(artistStr: string): { name: string; channelId?: string }[] {
    if (!artistStr) return [];
    const separatorRe = /,\s*|\s+feat\.\s+|\s+ft\.\s+|\s+&\s+/i;
    const parts = artistStr
      .split(separatorRe)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length <= 1) return [];
    return parts.map((name) => ({ name }));
  }

  async function searchTracks(query: string, type: SearchResultType): Promise<SearchResult[]> {
    const results = await $fetch<SearchResult[]>(useApiUrl('/api/search'), {
      query: { q: query, type }
    });
    return results ?? [];
  }

  function clearImportResult(): void {
    importResult.value = null;
  }

  async function importPlaylist(
    url: string,
    platform: 'youtube' | 'spotify'
  ): Promise<PlaylistSummary | null> {
    try {
      importCancelled.value = false;
      importSource.value = null;
      importProgress.value = { current: 0, total: 0 };
      importResult.value = null;
      importingUrl.value = url;
      importingPlatform.value = platform;

      let successCount = 0;
      let failedCount = 0;
      let skippedCount = 0;
      let alreadyExistsCount = 0;
      const successTracks: import('../types/playlists.types').SuccessTrack[] = [];
      const failedTracks: FailedTrack[] = [];
      const skippedTracks: SkippedTrackEntry[] = [];
      const alreadyExistsTracks: SkippedTrackEntry[] = [];

      const result = await $fetch<{
        name: string;
        description: string;
        imageUrl: string;
        tracks: Track[];
        isTruncated?: boolean;
      }>(
        useApiUrl(`/api/import/${platform}`),
        withAuthOptions({
          method: 'POST',
          body: { url }
        })
      );

      if (importCancelled.value) {
        importCancelled.value = false;
        importProgress.value = null;
        importingUrl.value = null;
        importingPlatform.value = null;
        return null;
      }

      importSource.value = { name: result.name, imageUrl: result.imageUrl };
      importProgress.value = { current: 0, total: result.tracks.length };

      let targetPlaylist = playlists.value.find((p) => p.name === result.name);

      if (!targetPlaylist) {
        targetPlaylist =
          (await create({
            name: result.name,
            description: result.description,
            imageUrl: result.imageUrl
          })) || undefined;
      }

      if (!targetPlaylist) {
        importProgress.value = null;
        return null;
      }
      const targetId = targetPlaylist.id;

      const normalizeString = (str: string): string => {
        return str
          .toLowerCase()
          .replace(/\s+/g, ' ')
          .replace(/[()[\]]/g, '')
          .replace(/official\s+video|official\s+audio|lyric\s+video|lyrics|video|audio/gi, '')
          .trim();
      };

      const primaryArtist = (artist: string): string => {
        return normalizeString(artist.split(/\s+feat\.\s+|\s+ft\.\s+|\s+&\s+|,\s*/i)[0] ?? artist);
      };

      const trackKey = (title: string, artist: string): string =>
        `${normalizeString(title)}|${primaryArtist(artist)}`;

      const playlistDetail = await fetchDetail(targetPlaylist.id);
      const existingTrackIds = new Set(
        playlistDetail?.tracks.map((t) => t.videoId) || targetPlaylist.trackIds || []
      );
      const existingKeyToTrack = new Map(
        (playlistDetail?.tracks ?? []).map((t) => [
          trackKey(t.title, t.artist),
          { title: t.title, artist: t.artist, thumbnailUrl: t.thumbnailUrl, videoId: t.videoId }
        ])
      );
      const initialTrackKeys = new Set(existingKeyToTrack.keys());
      const initialTrackIds = new Set(existingTrackIds);
      const knownTracksById = new Map(
        [...existingKeyToTrack.values()].map((track) => [track.videoId, track])
      );
      const knownTracksByKey = new Map(existingKeyToTrack);
      const importedTrackKeys = new Set<string>();
      const processedIncomingKeys = new Set<string>();

      const CONCURRENT_IMPORTS = 5;
      const importTrack = async (rawTrack: Track): Promise<void> => {
        let track = rawTrack;
        const originalTitle = track.title;
        const originalArtist = track.artist;

        const incomingKey = trackKey(track.title, track.artist);

        if (processedIncomingKeys.has(incomingKey)) {
          skippedCount++;
          skippedTracks.push({
            incoming: {
              title: track.title,
              artist: track.artist,
              thumbnailUrl: track.thumbnailUrl,
              videoId: track.videoId
            },
            existing: existingKeyToTrack.get(incomingKey) || {
              title: track.title,
              artist: track.artist,
              thumbnailUrl: track.thumbnailUrl,
              videoId: track.videoId
            }
          });
          return;
        }
        processedIncomingKeys.add(incomingKey);

        if (initialTrackKeys.has(incomingKey)) {
          alreadyExistsCount++;
          const existingTrack = existingKeyToTrack.get(incomingKey) || {
            title: track.title,
            artist: track.artist,
            thumbnailUrl: track.thumbnailUrl,
            videoId: track.videoId
          };
          alreadyExistsTracks.push({
            incoming: {
              title: track.title,
              artist: track.artist,
              thumbnailUrl: track.thumbnailUrl,
              videoId: track.videoId
            },
            existing: existingTrack
          });
          return;
        }

        if (importedTrackKeys.has(incomingKey)) {
          skippedCount++;
          skippedTracks.push({
            incoming: {
              title: track.title,
              artist: track.artist,
              thumbnailUrl: track.thumbnailUrl,
              videoId: track.videoId
            },
            existing: {
              title: track.title,
              artist: track.artist,
              thumbnailUrl: track.thumbnailUrl,
              videoId: track.videoId
            }
          });
          return;
        }

        const needsSongResolution =
          platform === 'spotify' ||
          (platform === 'youtube' && (!track.isSong || originalTitle !== track.title));

        if (needsSongResolution) {
          const searchQuery = `${track.title} ${track.artist}`.trim();
          if (searchQuery) {
            try {
              const searchRes = await searchTracks(searchQuery, 'song');
              const songMatch =
                platform === 'spotify' ? findBestTrackMatch(rawTrack, searchRes) : searchRes[0];
              const needsVideo =
                platform === 'spotify' &&
                (!songMatch ||
                  (!initialTrackIds.has(songMatch.id) && isUnwantedVersion(rawTrack, songMatch)));
              const video = needsVideo
                ? findBestVideoMatch(rawTrack, await searchTracks(searchQuery, 'video'))
                : null;
              const ytTrack = video ? null : songMatch;
              if (ytTrack) {
                const resolvedArtist = ytTrack.artist || track.artist;
                const resolvedArtists =
                  ytTrack.artists && ytTrack.artists.length > 0
                    ? ytTrack.artists.map((a) => ({ name: a.name, channelId: a.id }))
                    : splitArtistString(resolvedArtist);
                track = {
                  ...track,
                  videoId: ytTrack.id,
                  title: ytTrack.title,
                  artist: resolvedArtist,
                  artistId: ytTrack.artistId,
                  artists: resolvedArtists,
                  thumbnailUrl: ytTrack.thumbnailUrl,
                  durationSeconds: ytTrack.durationSeconds ?? track.durationSeconds,
                  isSong: true
                };
              } else if (video) {
                track = {
                  ...track,
                  videoId: video.id,
                  durationSeconds: video.durationSeconds || track.durationSeconds
                };
              } else if (platform === 'spotify') {
                failedCount++;
                failedTracks.push({
                  title: originalTitle,
                  artist: originalArtist,
                  thumbnailUrl: rawTrack.thumbnailUrl
                });
                return;
              }
            } catch (e) {
              if (platform === 'spotify') {
                console.error(`Search failed for ${searchQuery}`, e);
                failedCount++;
                failedTracks.push({
                  title: originalTitle,
                  artist: originalArtist,
                  thumbnailUrl: rawTrack.thumbnailUrl
                });
                return;
              }
            }
          }
        }

        const resolvedKey = trackKey(track.title, track.artist);
        if (
          track.videoId &&
          !existingTrackIds.has(track.videoId) &&
          !initialTrackKeys.has(resolvedKey) &&
          !importedTrackKeys.has(resolvedKey)
        ) {
          existingTrackIds.add(track.videoId);
          importedTrackKeys.add(resolvedKey);
          const knownTrack = {
            title: track.title,
            artist: track.artist,
            thumbnailUrl: track.thumbnailUrl,
            videoId: track.videoId
          };
          knownTracksById.set(track.videoId, knownTrack);
          knownTracksByKey.set(resolvedKey, knownTrack);
          try {
            await addTrack(targetId, {
              videoId: track.videoId,
              title: track.title,
              artist: track.artist,
              artistId: track.artistId,
              artists: track.artists ?? [],
              thumbnailUrl: track.thumbnailUrl,
              durationMs: track.durationSeconds * 1000
            });
            successCount++;
            successTracks.push({
              title: track.title,
              artist: track.artist,
              thumbnailUrl: track.thumbnailUrl
            });
          } catch {
            failedCount++;
            failedTracks.push({
              title: originalTitle,
              artist: originalArtist,
              thumbnailUrl: rawTrack.thumbnailUrl
            });
          }
        } else if (!track.videoId) {
          failedCount++;
          failedTracks.push({
            title: originalTitle,
            artist: originalArtist,
            thumbnailUrl: rawTrack.thumbnailUrl
          });
        } else {
          const incoming = {
            title: originalTitle,
            artist: originalArtist,
            thumbnailUrl: rawTrack.thumbnailUrl,
            videoId: track.videoId
          };
          const entry: SkippedTrackEntry = {
            incoming,
            existing:
              knownTracksById.get(track.videoId) ?? knownTracksByKey.get(resolvedKey) ?? incoming
          };
          if (initialTrackIds.has(track.videoId) || initialTrackKeys.has(resolvedKey)) {
            alreadyExistsCount++;
            alreadyExistsTracks.push(entry);
          } else {
            skippedCount++;
            skippedTracks.push(entry);
          }
        }
      };

      const pendingTracks = result.tracks.values();
      let processedCount = 0;
      const importPendingTracks = async (): Promise<void> => {
        for (const rawTrack of pendingTracks) {
          if (importCancelled.value) return;
          await importTrack(rawTrack);
          processedCount++;
          importProgress.value = { current: processedCount, total: result.tracks.length };
        }
      };
      await Promise.all(Array.from({ length: CONCURRENT_IMPORTS }, importPendingTracks));

      importCancelled.value = false;
      importProgress.value = null;
      importingUrl.value = null;
      importingPlatform.value = null;
      importResult.value = {
        success: successCount,
        failed: failedCount,
        skipped: skippedCount,
        alreadyExists: alreadyExistsCount,
        successTracks,
        failedTracks,
        skippedTracks,
        alreadyExistsTracks,
        isTruncated: result.isTruncated ?? false
      };
      return targetPlaylist;
    } catch {
      importCancelled.value = false;
      importProgress.value = null;
      importingUrl.value = null;
      importingPlatform.value = null;
      error.value = t('playlists.errors.import') || 'Failed to import playlist';
      return null;
    }
  }

  async function reorderTrack(
    playlistId: string,
    fromIndex: number,
    toIndex: number
  ): Promise<boolean> {
    if (fromIndex === toIndex) return true;

    try {
      const response = await $fetch<{ success: boolean }>(
        useApiUrl(`/api/playlists/${playlistId}/reorder`),
        withAuthOptions({
          method: 'PATCH',
          body: { fromIndex, toIndex }
        })
      );
      return response.success;
    } catch {
      return false;
    }
  }

  function cancelImport(): void {
    importCancelled.value = true;
  }

  return {
    playlists,
    sharedPlaylists,
    isLoading,
    error,
    importProgress,
    importSource,
    importCancelled,
    importResult,
    importingUrl,
    importingPlatform,
    isTrackInPlaylist,
    isTrackInAnyPlaylist,
    fetchAll,
    create,
    update,
    remove,
    addTrack,
    cancelImport,
    clearImportResult,
    removeTrack,
    reorderTrack,
    fetchDetail,
    importPlaylist
  };
});
