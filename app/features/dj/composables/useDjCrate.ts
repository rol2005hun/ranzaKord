import { getMatch, sortByMatch } from '../utils/matching';
import { getFittingItems, getSuggestions } from '../utils/suggestions';

import type { CatalogResults, CrateItem, CrateSource } from '../types/dj.types';
import type { Track } from '@/features/player/types/player.types';
import type { PlaylistTrack } from '@/features/playlists/types/playlists.types';
import type { SearchResult, SearchResultType } from '@/features/search/types/search.types';

const QUEUE_ID = 'queue';
const LONGEST_SECONDS = 900;
const MAX_PICKS = 5;
const DISCOVERY_SHARE = 0.25;
const PAGE_SIZE = 50;
const PAGES_AT_ONCE = 3;

const pages = new Map<number, Promise<void>>();
let lastRequest = 0;

function toTrack({ durationMs, ...track }: PlaylistTrack): Track {
  return {
    videoId: track.videoId,
    title: track.title,
    artist: track.artist,
    artistId: track.artistId,
    thumbnailUrl: track.thumbnailUrl,
    durationSeconds: Math.round(durationMs / 1000)
  };
}

function fromSearch({
  id,
  title,
  artist,
  artists,
  artistId,
  thumbnailUrl,
  durationSeconds
}: SearchResult): Track {
  return {
    videoId: id,
    title,
    artist,
    artists,
    artistId,
    thumbnailUrl,
    durationSeconds: durationSeconds ?? 0
  };
}

function shuffle<T>(items: T[]): T[] {
  return items
    .map((item) => ({ item, order: Math.random() }))
    .sort((first, second) => first.order - second.order)
    .map(({ item }) => item);
}

export function useDjCrate() {
  const store = useDjStore();
  const library = useDjLibraryStore();
  const playerStore = usePlayerStore();
  const playlistsStore = usePlaylistsStore();
  const { t } = useNuxtApp().$i18n;

  const sources = computed<CrateSource[]>(() => [
    { value: QUEUE_ID, label: t('dj.crate.queue') },
    ...[...playlistsStore.playlists, ...playlistsStore.sharedPlaylists].map(({ id, name }) => ({
      value: id,
      label: name
    }))
  ]);

  const queueTracks = computed<Track[]>(() => {
    const { currentTrack, queue } = playerStore;
    const tracks = currentTrack ? [currentTrack, ...queue] : queue;
    return [...new Map(tracks.map((track) => [track.videoId, track])).values()];
  });

  const tracksById = computed(
    () => new Map(store.crateTracks.map((track) => [track.videoId, track]))
  );

  const items = computed<CrateItem[]>(() => {
    const onDecks = [store.decks.a.track?.videoId, store.decks.b.track?.videoId];
    return sortByMatch(
      [...new Set(store.crateIds)]
        .filter((videoId) => !onDecks.includes(videoId))
        .map((videoId) => toItem(videoId, tracksById.value.get(videoId) ?? null))
    );
  });

  const suggestions = computed(() => {
    const { features, tempo } = store.decks[store.liveDeck];
    return getSuggestions(items.value, features, tempo, store.usedIds, library.hasKeyLock);
  });

  const isLoading = computed(() => store.sourceId !== QUEUE_ID && playlistsStore.isLoading);
  function toItem(videoId: string, track: Track | null): CrateItem {
    const live = store.decks[store.liveDeck];
    const features = store.getFeatures(videoId);
    return { videoId, track, features, match: getMatch(features, live.features, live.tempo) };
  }

  function loadSource(id: string): void {
    pages.clear();
    store.sourceId = id;
    if (id === QUEUE_ID) {
      store.setCrate(queueTracks.value);
      return;
    }
    const playlist = [...playlistsStore.playlists, ...playlistsStore.sharedPlaylists].find(
      (item) => item.id === id
    );
    store.setCrate([]);
    store.crateIds = [...(playlist?.trackIds ?? [])];
  }

  async function fetchPage(offset: number): Promise<void> {
    const { sourceId } = store;
    const detail = await playlistsStore.fetchDetail(sourceId, { offset, limit: PAGE_SIZE });
    if (store.sourceId !== sourceId) return;
    if (!detail) {
      pages.delete(offset);
      return;
    }
    const isWhole = detail.tracks.length > PAGE_SIZE;
    const tracks = (isWhole ? detail.tracks.slice(offset, offset + PAGE_SIZE) : detail.tracks).map(
      toTrack
    );
    const following = tracks.length < PAGE_SIZE ? [] : store.crateIds.slice(offset + PAGE_SIZE);
    store.addCrateTracks(tracks);
    store.crateIds = [
      ...store.crateIds.slice(0, offset),
      ...tracks.map(({ videoId }) => videoId),
      ...following
    ];
  }

  function loadPage(offset: number): Promise<void> {
    const page = pages.get(offset) ?? fetchPage(offset);
    pages.set(offset, page);
    return page;
  }

  function getPageOffset(videoId: string): number {
    return Math.floor(store.crateIds.indexOf(videoId) / PAGE_SIZE) * PAGE_SIZE;
  }

  async function loadTracks(videoIds: string[]): Promise<void> {
    const request = ++lastRequest;
    const missing = videoIds.filter(
      (videoId) => !tracksById.value.has(videoId) && store.crateIds.includes(videoId)
    );
    const offsets = [...new Set(missing.map(getPageOffset))];
    for (let index = 0; index < offsets.length; index += PAGES_AT_ONCE) {
      if (request !== lastRequest) return;
      await Promise.all(offsets.slice(index, index + PAGES_AT_ONCE).map(loadPage));
    }
  }

  async function loadTrack(videoId: string): Promise<Track | null> {
    if (!tracksById.value.has(videoId) && store.crateIds.includes(videoId)) {
      await loadPage(getPageOffset(videoId));
    }
    return tracksById.value.get(videoId) ?? null;
  }

  async function findIds(search: string): Promise<string[]> {
    const { sourceId } = store;
    if (sourceId === QUEUE_ID || !search) return [];
    const detail = await playlistsStore.fetchDetail(sourceId, { search });
    if (!detail || store.sourceId !== sourceId) return [];
    store.addCrateTracks(detail.tracks.map(toTrack));
    return detail.tracks.map(({ videoId }) => videoId);
  }

  async function searchCategory(search: string, category: SearchResultType): Promise<Track[]> {
    const query = new URLSearchParams({ q: search, type: category, _v: '2' });
    const results = await $fetch<SearchResult[]>(useApiUrl(`/api/search?${query}`));
    return results.filter(({ type }) => type === category).map(fromSearch);
  }

  async function searchCatalog(search: string): Promise<CatalogResults> {
    if (!search || useAuthStore().currentUser?.isDemo) return { others: [], videos: [] };
    const [others, videos] = await Promise.all([
      searchCategory(search, 'song'),
      searchCategory(search, 'video').catch(() => [])
    ]);
    void library.lookUp([...others, ...videos].map(({ videoId }) => videoId));
    return { others, videos };
  }

  function orderChoices(choices: CrateItem[]): CrateItem[] {
    const { features, tempo } = store.decks[store.liveDeck];
    const fitting = getFittingItems(choices, features, tempo, library.hasKeyLock);
    if (fitting.length === 0) return shuffle(choices);
    const unknown = choices.filter((item) => !item.features);
    const isDiscovery = unknown.length > 0 && Math.random() < DISCOVERY_SHARE;
    const first = shuffle(isDiscovery ? unknown : fitting);
    return [...first, ...shuffle(choices.filter((item) => !first.includes(item)))];
  }

  async function getNextTrack(skippedIds: string[] = []): Promise<Track | null> {
    const planned = library.plannedTracks.find(({ videoId }) => !skippedIds.includes(videoId));
    if (planned) return planned;
    const candidates = items.value.filter(({ videoId }) => !skippedIds.includes(videoId));
    const fresh = candidates.filter(({ videoId }) => !store.usedIds.includes(videoId));
    const choices = fresh.length > 0 ? fresh : candidates;
    let longTrack: Track | null = null;
    for (const { videoId } of orderChoices(choices).slice(0, MAX_PICKS)) {
      const track = await loadTrack(videoId);
      if (track && track.durationSeconds <= LONGEST_SECONDS) return track;
      longTrack ??= track;
    }
    return longTrack;
  }

  return {
    sources,
    items,
    suggestions,
    queueTracks,
    isLoading,
    loadSource,
    toItem,
    loadTrack,
    loadTracks,
    findIds,
    searchCatalog,
    getNextTrack
  };
}
