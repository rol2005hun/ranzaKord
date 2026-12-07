import { getTrackArtists } from '@/utils/artist';

import type {
  ArtistExtrasResponse,
  ArtistInsight
} from '@/features/player/types/artistInsights.types';
import type { ArtistDetail } from '@/features/search/types/search.types';

const insightCache = new Map<string, ArtistInsight>();
const MAX_INSIGHT_CACHE_ENTRIES = 50;

function storeInsightCache(key: string, value: ArtistInsight): void {
  if (insightCache.has(key)) {
    insightCache.delete(key);
  } else if (insightCache.size >= MAX_INSIGHT_CACHE_ENTRIES) {
    const oldestKey = insightCache.keys().next().value;
    if (oldestKey !== undefined) {
      insightCache.delete(oldestKey);
    }
  }
  insightCache.set(key, value);
}

export function useFullscreenArtistInsights() {
  const player = usePlayer();
  const layoutStore = useLayoutStore();
  const { customFetch } = useApi();
  const { locale } = useI18n();

  const insights = ref<ArtistInsight[]>([]);
  const isLoading = ref(false);
  let activeFetchToken = 0;

  async function translateBio(
    text: string,
    targetLang: string
  ): Promise<{ description: string; originalDescription?: string; isTranslated: boolean }> {
    try {
      const res = await customFetch<{ translatedText: string; detectedLang?: string }>(
        '/api/player/translate',
        {
          method: 'POST',
          body: { text, targetLang }
        }
      );
      const translated = res?.translatedText?.trim();
      const sameLang = res?.detectedLang?.toLowerCase() === targetLang.toLowerCase();
      if (translated && !sameLang && translated !== text.trim()) {
        return {
          description: translated,
          originalDescription: text,
          isTranslated: true
        };
      }
    } catch {
      void 0;
    }
    return { description: text, isTranslated: false };
  }

  async function fetchArtistInsight(
    id: string | undefined,
    name: string,
    targetLang: string
  ): Promise<ArtistInsight> {
    const cacheKey = `${id || ''}::${name.toLowerCase()}::${targetLang}`;
    const cached = insightCache.get(cacheKey);
    if (cached) {
      insightCache.delete(cacheKey);
      insightCache.set(cacheKey, cached);
      return cached;
    }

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
    const rawBio = cleanDesc || extras?.bio?.trim() || undefined;

    let description = rawBio;
    let originalDescription: string | undefined;
    let isTranslated = false;

    if (rawBio) {
      const translated = await translateBio(rawBio, targetLang);
      description = translated.description;
      originalDescription = translated.originalDescription;
      isTranslated = translated.isTranslated;
    }

    const insight: ArtistInsight = {
      id: detail?.id || id || name,
      name: detail?.name || name,
      thumbnailUrl: detail?.thumbnailUrl || '',
      bannerUrl: detail?.bannerUrl,
      description,
      originalDescription,
      isTranslated,
      origin: extras?.origin,
      activeYears: extras?.activeYears,
      genres: extras?.genres || [],
      concerts: extras?.concerts || [],
      topSongs: (detail?.topSongs || []).slice(0, 5),
      albums: (detail?.albums || []).slice(0, 6),
      externalLinks: extras?.externalLinks || []
    };

    storeInsightCache(cacheKey, insight);
    return insight;
  }

  async function loadForCurrentTrack(): Promise<void> {
    const track = player.currentTrack.value;
    if (!layoutStore.isMinimalistView || !track) {
      return;
    }

    const artists = getTrackArtists(track);
    if (artists.length === 0) {
      insights.value = [];
      return;
    }

    const targetLang = locale.value || 'en';
    const token = ++activeFetchToken;
    isLoading.value = true;

    insights.value = artists.map((artist) => {
      const cacheKey = `${artist.id || ''}::${artist.name.toLowerCase()}::${targetLang}`;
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
          const result = await fetchArtistInsight(artist.id, artist.name, targetLang);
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
    [
      () => player.currentTrack.value?.videoId,
      () => layoutStore.isMinimalistView,
      () => locale.value
    ],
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
