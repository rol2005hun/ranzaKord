import type {
  SpotifyApiImage,
  SpotifyApiPage,
  SpotifyApiPlaylist,
  SpotifyApiPlaylistItem,
  SpotifyImportPlaylist,
  SpotifyImportTrack,
  SpotifyPlaylistRequestOptions
} from '../types/spotify.types';

const SPOTIFY_API_HOST = 'spotify81.p.rapidapi.com';
const REQUEST_TIMEOUT_MS = 25000;
const DEFAULT_RETRY_DELAY_MS = 1200;
const MAX_ATTEMPTS = 3;
const MAX_PLAYLIST_ITEMS = 5000;
const THUMBNAIL_WIDTH = 300;

export const SPOTIFY_PAGE_SIZE = 100;

export function extractSpotifyPlaylistId(url: string): string | null {
  return url.match(/playlist[/:]([A-Za-z0-9]{22})(?![A-Za-z0-9])/)?.[1] ?? null;
}

function wait(durationMs: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, durationMs));
}

function pickThumbnailUrl(images: SpotifyApiImage[]): string {
  const preferred = images.find(({ width }) => width === THUMBNAIL_WIDTH) ?? images[0];
  return preferred?.url ?? '';
}

function toImportTracks(items: SpotifyApiPlaylistItem[]): SpotifyImportTrack[] {
  return items.flatMap(({ track }) => {
    if (!track?.name) return [];
    const artistNames = (track.artists ?? []).flatMap(({ name }) => (name ? [name] : []));
    return [
      {
        title: track.name,
        artist: artistNames.join(', ') || 'Unknown Artist',
        videoId: '',
        thumbnailUrl: pickThumbnailUrl(track.album?.images ?? []),
        durationSeconds: Math.round((track.duration_ms ?? 0) / 1000)
      }
    ];
  });
}

async function requestSpotifyApi<T>(
  path: string,
  apiKey: string,
  fetcher: typeof fetch,
  retryDelayMs: number
): Promise<T> {
  let status = 0;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const response = await fetcher(`https://${SPOTIFY_API_HOST}/${path}`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        Accept: 'application/json',
        'x-rapidapi-key': apiKey,
        'x-rapidapi-host': SPOTIFY_API_HOST
      }
    });
    if (response.ok) return (await response.json()) as T;
    status = response.status;
    if (status !== 429) break;
    if (attempt < MAX_ATTEMPTS) await wait(retryDelayMs * attempt);
  }
  throw new Error(`Spotify playlist API HTTP ${status}`);
}

export async function fetchFullSpotifyPlaylist(
  playlistId: string,
  apiKey: string,
  options: SpotifyPlaylistRequestOptions = {}
): Promise<SpotifyImportPlaylist> {
  const { fetcher = fetch, retryDelayMs = DEFAULT_RETRY_DELAY_MS } = options;
  const playlist = await requestSpotifyApi<SpotifyApiPlaylist>(
    `playlist?id=${playlistId}`,
    apiKey,
    fetcher,
    retryDelayMs
  );

  if (!playlist.name || !playlist.tracks?.items) {
    throw new Error('Spotify playlist API returned an unexpected response');
  }

  const items = [...playlist.tracks.items];
  const total = playlist.tracks.total ?? items.length;
  const reachableTotal = Math.min(total, MAX_PLAYLIST_ITEMS);

  try {
    while (items.length < reachableTotal) {
      const page = await requestSpotifyApi<SpotifyApiPage>(
        `playlist_tracks?id=${playlistId}&offset=${items.length}&limit=${SPOTIFY_PAGE_SIZE}`,
        apiKey,
        fetcher,
        retryDelayMs
      );
      if (!page.items?.length) break;
      items.push(...page.items);
    }
  } catch (error) {
    if (items.length === 0) throw error;
    console.warn(`[spotify-import] Stopped at ${items.length}/${total} tracks:`, error);
  }

  return {
    name: playlist.name,
    description: playlist.description ?? '',
    imageUrl: playlist.images?.[0]?.url ?? '',
    tracks: toImportTracks(items),
    isTruncated: items.length < total
  };
}
