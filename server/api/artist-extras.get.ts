import type {
  ArtistConcert,
  ArtistExtrasResponse,
  ArtistExternalLink
} from '../../app/features/player/types/artistInsights.types';

interface WikipediaSummaryResponse {
  type?: string;
  extract?: string;
  content_urls?: {
    desktop?: {
      page?: string;
    };
  };
}

interface MusicBrainzArtistItem {
  name?: string;
  country?: string;
  area?: {
    name?: string;
  };
  'life-span'?: {
    begin?: string;
    end?: string;
    ended?: boolean;
  };
  tags?: Array<{
    name?: string;
    count?: number;
  }>;
}

interface MusicBrainzSearchResponse {
  artists?: MusicBrainzArtistItem[];
}

interface BandsintownOffer {
  url?: string;
}

interface BandsintownEvent {
  id?: string | number;
  title?: string;
  datetime?: string;
  url?: string;
  venue?: {
    name?: string;
    city?: string;
    country?: string;
  };
  offers?: BandsintownOffer[];
}

export default defineCachedEventHandler(
  async (event): Promise<ArtistExtrasResponse> => {
    const query = getQuery(event);
    const rawName = (query['name'] as string | undefined)?.trim() || '';

    if (!rawName) {
      return {
        genres: [],
        concerts: [],
        externalLinks: []
      };
    }

    const cleanName = rawName.replace(/\s*-\s*(topic|téma)$/i, '').trim();
    const encodedName = encodeURIComponent(cleanName);

    const [wikiResult, mbResult, concertsResult] = await Promise.allSettled([
      fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodedName}`, {
        signal: AbortSignal.timeout(3500),
        headers: { Accept: 'application/json' }
      }).then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as WikipediaSummaryResponse;
      }),
      fetch(`https://musicbrainz.org/ws/2/artist/?query=artist:"${encodedName}"&fmt=json&limit=1`, {
        signal: AbortSignal.timeout(3500),
        headers: {
          Accept: 'application/json',
          'User-Agent': 'ranzaKord/1.0 (https://kord.ranzak.dev)'
        }
      }).then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as MusicBrainzSearchResponse;
      }),
      fetch(`https://rest.bandsintown.com/artists/${encodedName}/events?app_id=ranzaKord`, {
        signal: AbortSignal.timeout(3500),
        headers: { Accept: 'application/json' }
      }).then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as unknown;
        return Array.isArray(data) ? (data as BandsintownEvent[]) : null;
      })
    ]);

    let bio: string | undefined;
    const externalLinks: ArtistExternalLink[] = [];

    if (wikiResult.status === 'fulfilled' && wikiResult.value) {
      const wiki = wikiResult.value;
      if (wiki.type === 'standard' && wiki.extract && !wiki.extract.includes('may refer to:')) {
        bio = wiki.extract;
        if (wiki.content_urls?.desktop?.page) {
          externalLinks.push({
            label: 'Wikipedia',
            url: wiki.content_urls.desktop.page
          });
        }
      }
    }

    let origin: string | undefined;
    let activeYears: string | undefined;
    let genres: string[] = [];

    if (mbResult.status === 'fulfilled' && mbResult.value?.artists?.[0]) {
      const mb = mbResult.value.artists[0];
      origin = mb.area?.name || mb.country || undefined;
      const begin = mb['life-span']?.begin?.slice(0, 4);
      const end = mb['life-span']?.end?.slice(0, 4);
      if (begin) {
        activeYears = end ? `${begin}–${end}` : `${begin}–`;
      }
      if (mb.tags && mb.tags.length > 0) {
        genres = mb.tags
          .filter((t) => Boolean(t.name))
          .sort((a, b) => (b.count || 0) - (a.count || 0))
          .slice(0, 6)
          .map((t) => t.name as string);
      }
    }

    const concerts: ArtistConcert[] = [];
    if (concertsResult.status === 'fulfilled' && concertsResult.value) {
      for (const item of concertsResult.value.slice(0, 6)) {
        if (!item.datetime || !item.url) continue;
        concerts.push({
          id: String(item.id || `${item.datetime}-${item.venue?.name || ''}`),
          title: item.title || item.venue?.name || cleanName,
          datetime: item.datetime,
          venueName: item.venue?.name || '',
          city: item.venue?.city || '',
          country: item.venue?.country || '',
          url: item.url,
          offersUrl: item.offers?.[0]?.url
        });
      }
    }

    return {
      bio,
      origin,
      activeYears,
      genres,
      concerts,
      externalLinks
    };
  },
  {
    maxAge: 60 * 60,
    name: 'artist-extras',
    getKey: (event) => {
      const query = getQuery(event);
      return String(query['name'] || '')
        .trim()
        .toLowerCase();
    }
  }
);
