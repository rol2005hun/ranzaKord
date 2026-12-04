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

interface TrackerArtist {
  id: number;
  name?: string;
  on_tour?: boolean;
}

interface TrackerSearchResponse {
  artists?: TrackerArtist[];
}

interface TrackerEvent {
  id: number;
  title?: string | null;
  starts_at?: string;
  venue_id?: number;
}

interface TrackerVenue {
  id: number;
  name?: string;
  city?: string;
  country?: string;
}

interface TrackerArtistEventsResponse {
  events?: TrackerEvent[];
  venues?: TrackerVenue[];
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

async function fetchConcertsFromTracker(
  cleanName: string,
  rapidapiKey: string
): Promise<ArtistConcert[]> {
  if (!rapidapiKey) return [];
  const headers = {
    Accept: 'application/json',
    'x-rapidapi-key': rapidapiKey,
    'x-rapidapi-host': 'concerts-artists-events-tracker.p.rapidapi.com'
  };

  const searchRes = await fetch(
    `https://concerts-artists-events-tracker.p.rapidapi.com/search?keyword=${encodeURIComponent(cleanName)}`,
    {
      signal: AbortSignal.timeout(4000),
      headers
    }
  );
  if (!searchRes.ok) return [];
  const searchData = (await searchRes.json()) as TrackerSearchResponse;
  const artists = searchData.artists || [];
  if (artists.length === 0) return [];

  const normalizedTarget = cleanName.toLowerCase();
  const matched =
    artists.find((a) => (a.name || '').trim().toLowerCase() === normalizedTarget) || artists[0];
  if (!matched?.id) return [];

  const eventsRes = await fetch(
    `https://concerts-artists-events-tracker.p.rapidapi.com/artist/events?artist_id=${matched.id}`,
    {
      signal: AbortSignal.timeout(4000),
      headers
    }
  );
  if (!eventsRes.ok) return [];
  const eventsData = (await eventsRes.json()) as TrackerArtistEventsResponse;
  const venueMap = new Map<number, TrackerVenue>();
  for (const v of eventsData.venues || []) {
    venueMap.set(v.id, v);
  }

  const concerts: ArtistConcert[] = [];
  for (const ev of (eventsData.events || []).slice(0, 6)) {
    if (!ev.starts_at) continue;
    const venue = ev.venue_id ? venueMap.get(ev.venue_id) : undefined;
    concerts.push({
      id: String(ev.id),
      title: ev.title || venue?.name || cleanName,
      datetime: ev.starts_at,
      venueName: venue?.name || '',
      city: venue?.city || '',
      country: venue?.country || '',
      url: `https://www.bandsintown.com/e/${ev.id}`
    });
  }
  return concerts;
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
      fetchConcertsFromTracker(cleanName, rapidapiKey)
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

    const concerts: ArtistConcert[] =
      concertsResult.status === 'fulfilled' ? concertsResult.value : [];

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
    name: 'artist-extras-v4',
    getKey: (event) => {
      const query = getQuery(event);
      return String(query['name'] || '')
        .trim()
        .toLowerCase();
    }
  }
);
