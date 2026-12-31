import type {
  ArtistConcert,
  ArtistExtrasResponse,
  ArtistExternalLink
} from '../../app/features/player/types/artistInsights.types';

interface CachedArtistExtras {
  isComplete: boolean;
  extras: ArtistExtrasResponse;
}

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
  id?: string;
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

interface MusicBrainzEventRelation {
  type?: string;
  place?: {
    name?: string;
    area?: {
      name?: string;
    };
  };
  area?: {
    name?: string;
  };
  url?: {
    resource?: string;
  };
}

interface MusicBrainzEventItem {
  id: string;
  name?: string;
  type?: string;
  time?: string;
  cancelled?: boolean;
  'life-span'?: {
    begin?: string;
    end?: string;
    ended?: boolean;
  };
  relations?: MusicBrainzEventRelation[];
}

interface MusicBrainzEventsResponse {
  events?: MusicBrainzEventItem[];
}

interface SetlistFmCity {
  name?: string;
  country?: {
    name?: string;
  };
}

interface SetlistFmVenue {
  name?: string;
  city?: SetlistFmCity;
}

interface SetlistFmItem {
  id: string;
  eventDate?: string;
  tour?: {
    name?: string;
  };
  venue?: SetlistFmVenue;
  url?: string;
}

interface SetlistFmResponse {
  setlist?: SetlistFmItem[];
}

function parseSetlistDate(eventDate?: string): string | null {
  if (!eventDate) return null;
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(eventDate.trim());
  if (!match) return null;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

async function fetchConcertsFromSetlistFm(
  mbid: string,
  apiKey: string,
  fallbackName: string
): Promise<ArtistConcert[]> {
  if (!mbid || !apiKey) return [];
  const res = await fetch(
    `https://api.setlist.fm/rest/1.0/artist/${encodeURIComponent(mbid)}/setlists?p=1`,
    {
      signal: AbortSignal.timeout(4500),
      headers: {
        Accept: 'application/json',
        'x-api-key': apiKey
      }
    }
  );
  if (!res.ok) {
    console.warn(`[artist-extras] setlist.fm HTTP ${res.status} for mbid=${mbid}`);
    return [];
  }
  const data = (await res.json()) as SetlistFmResponse;
  const list = data.setlist || [];
  if (list.length === 0) return [];

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = list
    .map((item) => ({ item, isoDate: parseSetlistDate(item.eventDate) }))
    .filter((entry): entry is { item: SetlistFmItem; isoDate: string } =>
      Boolean(entry.isoDate && entry.isoDate >= today)
    )
    .sort((a, b) => a.isoDate.localeCompare(b.isoDate))
    .slice(0, 6);

  return upcoming.map(({ item, isoDate }) => ({
    id: item.id,
    title: item.tour?.name || item.venue?.name || fallbackName,
    datetime: isoDate,
    venueName: item.venue?.name || '',
    city: item.venue?.city?.name || '',
    country: item.venue?.city?.country?.name || '',
    url: item.url || `https://www.setlist.fm/setlist/${item.id}.html`
  }));
}

const MUSICBRAINZ_HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'ranzaKord/1.0 (https://kord.ranzak.dev)'
};
const MUSICBRAINZ_MIN_INTERVAL_MS = 1100;
const MUSICBRAINZ_MAX_ATTEMPTS = 3;
const TRACKER_COOLDOWN_MS = 60 * 60 * 1000;
const INCOMPLETE_TTL_MS = 10 * 60 * 1000;
let trackerBlockedUntil = 0;
let musicBrainzQueue: Promise<void> = Promise.resolve();
let lastMusicBrainzRequestAt = 0;

function fetchMusicBrainz<T>(url: string, timeoutMs = 4000): Promise<T | null> {
  const request = async (): Promise<Response> => {
    const elapsed = Date.now() - lastMusicBrainzRequestAt;
    if (elapsed < MUSICBRAINZ_MIN_INTERVAL_MS) {
      await new Promise((resolve) => setTimeout(resolve, MUSICBRAINZ_MIN_INTERVAL_MS - elapsed));
    }
    lastMusicBrainzRequestAt = Date.now();
    return fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: MUSICBRAINZ_HEADERS
    });
  };

  const run = async (): Promise<T | null> => {
    let res = await request();
    for (let attempt = 1; res.status === 503 && attempt < MUSICBRAINZ_MAX_ATTEMPTS; attempt++) {
      res = await request();
    }
    if (!res.ok) {
      console.warn(`[artist-extras] MusicBrainz HTTP ${res.status} for ${url}`);
      return null;
    }
    return (await res.json()) as T;
  };

  const result = musicBrainzQueue.then(run, run);
  musicBrainzQueue = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

async function fetchConcertsFromMusicBrainz(mbid: string): Promise<ArtistConcert[]> {
  if (!mbid) return [];
  const data = await fetchMusicBrainz<MusicBrainzEventsResponse>(
    `https://musicbrainz.org/ws/2/event?artist=${encodeURIComponent(mbid)}&limit=100&inc=place-rels+area-rels+url-rels&fmt=json`,
    5000
  );
  const events = data?.events || [];
  if (events.length === 0) return [];

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = events
    .filter((ev) => {
      if (ev.cancelled) return false;
      const begin = ev['life-span']?.begin;
      return Boolean(begin && begin >= today);
    })
    .sort((a, b) => (a['life-span']?.begin || '').localeCompare(b['life-span']?.begin || ''))
    .slice(0, 6);

  return upcoming.map((ev) => {
    const begin = ev['life-span']?.begin || '';
    const datetime = ev.time ? `${begin}T${ev.time}:00` : begin;
    const relations = ev.relations || [];
    const placeRel = relations.find((r) => Boolean(r.place?.name));
    const areaRel = relations.find((r) => Boolean(r.area?.name));
    const urlRel = relations.find((r) => Boolean(r.url?.resource));
    const venueName = placeRel?.place?.name || '';
    const city = placeRel?.place?.area?.name || areaRel?.area?.name || '';
    return {
      id: ev.id,
      title: ev.name || venueName || ev.type || 'Concert',
      datetime,
      venueName,
      city,
      country: '',
      url: urlRel?.url?.resource || `https://musicbrainz.org/event/${ev.id}`
    };
  });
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

function pauseTracker(response: Response): void {
  const retryAfterMs = Number(response.headers.get('retry-after')) * 1000;
  const cooldownMs = retryAfterMs > 0 ? retryAfterMs : TRACKER_COOLDOWN_MS;
  trackerBlockedUntil = Date.now() + cooldownMs;
  console.warn(
    `[artist-extras] RapidAPI limit reached, pausing for ${Math.ceil(cooldownMs / 60_000)} min`
  );
}

async function fetchConcertsFromTracker(
  cleanName: string,
  rapidapiKey: string
): Promise<ArtistConcert[] | null> {
  if (!rapidapiKey) return [];
  if (Date.now() < trackerBlockedUntil) return null;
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
  if (searchRes.status === 429) {
    pauseTracker(searchRes);
    return null;
  }
  if (!searchRes.ok) {
    console.warn(`[artist-extras] RapidAPI search HTTP ${searchRes.status} for "${cleanName}"`);
    return null;
  }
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
  if (eventsRes.status === 429) {
    pauseTracker(eventsRes);
    return null;
  }
  if (!eventsRes.ok) {
    console.warn(`[artist-extras] RapidAPI events HTTP ${eventsRes.status} for "${cleanName}"`);
    return null;
  }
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

const getArtistExtras = defineCachedFunction(
  async (rawName: string): Promise<CachedArtistExtras> => {
    const cleanName = rawName.replace(/\s*-\s*(topic|téma)$/i, '').trim();
    const encodedName = encodeURIComponent(cleanName);
    const config = useRuntimeConfig();
    const rapidapiKey = String(config.rapidapiKey || process.env.NUXT_RAPIDAPI_KEY || '').trim();
    const setlistFmApiKey = String(
      config.setlistFmApiKey || process.env.NUXT_SETLIST_FM_API_KEY || ''
    ).trim();

    const [wikiResult, mbResult, concertsResult] = await Promise.allSettled([
      fetchWikipediaBio(cleanName),
      fetchMusicBrainz<MusicBrainzSearchResponse>(
        `https://musicbrainz.org/ws/2/artist/?query=artist:"${encodedName}"&fmt=json&limit=1`,
        3500
      ),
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
    let artistMbid: string | undefined;

    if (mbResult.status === 'fulfilled' && mbResult.value?.artists?.[0]) {
      const mb = mbResult.value.artists[0];
      artistMbid = mb.id;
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

    let concerts: ArtistConcert[] =
      concertsResult.status === 'fulfilled' ? (concertsResult.value ?? []) : [];
    const isComplete =
      wikiResult.status === 'fulfilled' &&
      mbResult.status === 'fulfilled' &&
      mbResult.value !== null &&
      concertsResult.status === 'fulfilled' &&
      concertsResult.value !== null;

    if (concerts.length === 0 && artistMbid) {
      try {
        concerts = await fetchConcertsFromMusicBrainz(artistMbid);
      } catch {
        concerts = [];
      }
    }

    if (concerts.length === 0 && artistMbid && setlistFmApiKey) {
      try {
        concerts = await fetchConcertsFromSetlistFm(artistMbid, setlistFmApiKey, cleanName);
      } catch {
        concerts = [];
      }
    }

    return {
      isComplete,
      extras: { bio, origin, activeYears, genres, concerts, externalLinks }
    };
  },
  {
    maxAge: 60 * 60 * 6,
    name: 'artist-extras-v7',
    getKey: (rawName: string) => rawName.toLowerCase(),
    validate: (entry) =>
      entry.value !== undefined &&
      (entry.value.isComplete || Date.now() - (entry.mtime ?? 0) < INCOMPLETE_TTL_MS)
  }
);

export default defineEventHandler(async (event): Promise<ArtistExtrasResponse> => {
  const rawName = String(getQuery(event)['name'] ?? '').trim();
  if (!rawName) return { genres: [], concerts: [], externalLinks: [] };
  return (await getArtistExtras(rawName)).extras;
});
