import type {
  ArtistConcert,
  ArtistExtrasResponse,
  ArtistExternalLink
} from '../../app/features/player/types/artistInsights.types';

interface WikipediaSummaryResponse {
  type?: string;
  title?: string;
  description?: string;
  extract?: string;
  content_urls?: {
    desktop?: {
      page?: string;
    };
  };
}

interface WikipediaSearchResponse {
  query?: {
    search?: Array<{
      title?: string;
    }>;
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

interface RapidApiEventVenue {
  name?: string;
  city?: string;
  country?: string;
}

interface RapidApiEventLink {
  link?: string;
}

interface RapidApiEventItem {
  event_id?: string;
  name?: string;
  link?: string;
  start_time?: string;
  venue?: RapidApiEventVenue;
  ticket_links?: RapidApiEventLink[];
  info_links?: RapidApiEventLink[];
}

interface RapidApiEventsResponse {
  data?: RapidApiEventItem[];
}

const DISAMBIGUATION_RE =
  /\b(surname|given name|disambiguation|may refer to|can refer to|notable people with this|egyértelműsítő|vezetéknév|keresztnév)\b/i;

const MUSIC_RE =
  /\b(singer|musician|rapper|band|songwriter|vocalist|dj|disc jockey|record producer|composer|recording artist|music group|rock|pop|hip hop|electronic|énekes|zenész|együttes|zenekar|dalszerző)\b/i;

function isValidWikiBio(
  wiki: WikipediaSummaryResponse | null,
  requireMusicSignal: boolean
): boolean {
  if (!wiki || wiki.type !== 'standard' || !wiki.extract) return false;
  const combined = `${wiki.description || ''} ${wiki.extract}`;
  if (DISAMBIGUATION_RE.test(combined)) return false;
  if (requireMusicSignal && !MUSIC_RE.test(combined)) return false;
  return true;
}

async function fetchWikiSummary(
  lang: 'en' | 'hu',
  title: string
): Promise<WikipediaSummaryResponse | null> {
  const res = await fetch(
    `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
    {
      signal: AbortSignal.timeout(3000),
      headers: { Accept: 'application/json' }
    }
  );
  if (!res.ok) return null;
  return (await res.json()) as WikipediaSummaryResponse;
}

async function fetchWikipediaBio(cleanName: string): Promise<{ bio?: string; url?: string }> {
  const directEn = await fetchWikiSummary('en', cleanName).catch(() => null);
  if (isValidWikiBio(directEn, false)) {
    return {
      bio: directEn?.extract,
      url: directEn?.content_urls?.desktop?.page
    };
  }

  const searchRes = await fetch(
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`"${cleanName}" (musician OR singer OR band OR rapper)`)}&format=json&srlimit=3`,
    {
      signal: AbortSignal.timeout(3000),
      headers: { Accept: 'application/json' }
    }
  )
    .then(async (res) => (res.ok ? ((await res.json()) as WikipediaSearchResponse) : null))
    .catch(() => null);

  for (const item of searchRes?.query?.search || []) {
    if (!item.title) continue;
    const candidate = await fetchWikiSummary('en', item.title).catch(() => null);
    if (isValidWikiBio(candidate, true)) {
      const nameTokens = cleanName
        .toLowerCase()
        .split(/\s+/)
        .filter((t) => t.length >= 2);
      const titleLower = (candidate?.title || '').toLowerCase();
      if (nameTokens.some((tok) => titleLower.includes(tok))) {
        return {
          bio: candidate?.extract,
          url: candidate?.content_urls?.desktop?.page
        };
      }
    }
  }

  const directHu = await fetchWikiSummary('hu', cleanName).catch(() => null);
  if (isValidWikiBio(directHu, true)) {
    return {
      bio: directHu?.extract,
      url: directHu?.content_urls?.desktop?.page
    };
  }

  return {};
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
    const config = useRuntimeConfig(event);
    const rapidapiKey = (config.rapidapiKey || process.env.NUXT_RAPIDAPI_KEY || '').trim();

    const concertsPromise: Promise<RapidApiEventItem[] | null> = rapidapiKey
      ? fetch(
          `https://real-time-events-search.p.rapidapi.com/search-events?query=${encodeURIComponent(`${cleanName} concert`)}&is_virtual=false`,
          {
            signal: AbortSignal.timeout(4000),
            headers: {
              Accept: 'application/json',
              'x-rapidapi-key': rapidapiKey,
              'x-rapidapi-host': 'real-time-events-search.p.rapidapi.com'
            }
          }
        ).then(async (res) => {
          if (!res.ok) return null;
          const json = (await res.json()) as RapidApiEventsResponse;
          return Array.isArray(json.data) ? json.data : null;
        })
      : Promise.resolve(null);

    const [wikiResult, mbResult, concertsResult] = await Promise.allSettled([
      fetchWikipediaBio(cleanName),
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
      concertsPromise
    ]);

    let bio: string | undefined;
    const externalLinks: ArtistExternalLink[] = [];

    if (wikiResult.status === 'fulfilled' && wikiResult.value.bio) {
      bio = wikiResult.value.bio;
      if (wikiResult.value.url) {
        externalLinks.push({
          label: 'Wikipedia',
          url: wikiResult.value.url
        });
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
        if (!item.start_time || !item.link) continue;
        concerts.push({
          id: String(item.event_id || `${item.start_time}-${item.venue?.name || ''}`),
          title: item.name || item.venue?.name || cleanName,
          datetime: item.start_time.replace(' ', 'T'),
          venueName: item.venue?.name || '',
          city: item.venue?.city || '',
          country: item.venue?.country || '',
          url: item.link,
          offersUrl: item.ticket_links?.[0]?.link || item.info_links?.[0]?.link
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
    name: 'artist-extras-v3',
    getKey: (event) => {
      const query = getQuery(event);
      return String(query['name'] || '')
        .trim()
        .toLowerCase();
    }
  }
);
