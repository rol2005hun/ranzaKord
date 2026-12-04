import { getTrackArtists } from '@/utils/artist';

import type {
  ArtistExtrasResponse,
  ArtistInsight
} from '@/features/player/types/artistInsights.types';
import type { ArtistDetail } from '@/features/search/types/search.types';

const insightCache = new Map<string, ArtistInsight>();

export function useFullscreenArtistInsights() {
  const player = usePlayer();
  const layoutStore = useLayoutStore();
  const { customFetch } = useApi();

  const insights = ref<ArtistInsight[]>([]);
  const isLoading = ref(false);
  let activeFetchToken = 0;

  async function fetchArtistInsight(id: string | undefined, name: string): Promise<ArtistInsight> {
    const cacheKey = `${id || ''}::${name.toLowerCase()}`;
    const cached = insightCache.get(cacheKey);
    if (cached) return cached;

    const artistQuery = encodeURIComponent(id || name);
    const extrasQuery = encodeURIComponent(name);

    const [detailRes, extrasRes] = await Promise.allSettled([
      customFetch<ArtistDetail>(`/api/artist?id=${artistQuery}`),
      customFetch<ArtistExtrasResponse>(`/api/artist-extras?name=${extrasQuery}`)
    ]);

    const detail = detailRes.status === 'fulfilled' ? detailRes.value : null;
    const extras = extrasRes.status === 'fulfilled' ? extrasRes.value : null;

    const rawDesc = detail?.description?.trim();
    const cleanDesc = rawDesc && !/^n\/?a$/i.test(rawDesc) ? rawDesc : '';
    const description = cleanDesc || extras?.bio?.trim() || undefined;

    const insight: ArtistInsight = {
      id: detail?.id || id || name,
      name: detail?.name || name,
      thumbnailUrl: detail?.thumbnailUrl || '',
      bannerUrl: detail?.bannerUrl,
      description,
      origin: extras?.origin,
      activeYears: extras?.activeYears,
      genres: extras?.genres || [],
      concerts: extras?.concerts || [],
      topSongs: (detail?.topSongs || []).slice(0, 5),
      albums: (detail?.albums || []).slice(0, 6),
      externalLinks: extras?.externalLinks || []
    };

    insightCache.set(cacheKey, insight);
    return insight;
  }

  async function loadForCurrentTrack(): Promise<void> {
    const track = player.currentTrack.value;
    if (!layoutStore.isFullscreenVisualizer || !track) {
      return;
    }

    const artists = getTrackArtists(track);
    if (artists.length === 0) {
      insights.value = [];
      return;
    }

    const token = ++activeFetchToken;
    isLoading.value = true;

    insights.value = artists.map((artist) => {
      const cacheKey = `${artist.id || ''}::${artist.name.toLowerCase()}`;
      const cached = insightCache.get(cacheKey);
      if (cached) return { ...cached, isLoading: false };
      return {
        id: artist.id || artist.name,
        name: artist.name,
        thumbnailUrl: '',
        genres: [],
        concerts: [],
        topSongs: [],
        albums: [],
        externalLinks: [],
        isLoading: true
      };
    });

    try {
      await Promise.all(
        artists.map(async (artist, idx) => {
          const result = await fetchArtistInsight(artist.id, artist.name);
          if (token !== activeFetchToken) return;
          const next = [...insights.value];
          next[idx] = { ...result, isLoading: false };
          insights.value = next;
        })
      );
    } finally {
      if (token === activeFetchToken) {
        isLoading.value = false;
      }
    }
  }

  watch(
    [() => player.currentTrack.value?.videoId, () => layoutStore.isFullscreenVisualizer],
    ([videoId, isOpen]) => {
      if (!isOpen || !videoId) {
        if (!videoId) insights.value = [];
        return;
      }
      loadForCurrentTrack().catch(() => {});
    },
    { immediate: true }
  );

  return {
    insights,
    isLoading
  };
}
