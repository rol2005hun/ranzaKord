export interface SpotifyApiImage {
  url?: string;
  width?: number | null;
}

export interface SpotifyApiTrack {
  name?: string;
  duration_ms?: number;
  artists?: { name?: string }[];
  album?: { images?: SpotifyApiImage[] };
}

export interface SpotifyApiPlaylistItem {
  track?: SpotifyApiTrack | null;
}

export interface SpotifyApiPage {
  total?: number;
  items?: SpotifyApiPlaylistItem[];
}

export interface SpotifyApiPlaylist {
  name?: string;
  description?: string | null;
  images?: SpotifyApiImage[];
  tracks?: SpotifyApiPage;
}

export interface SpotifyImportTrack {
  title: string;
  artist: string;
  videoId: string;
  thumbnailUrl: string;
  durationSeconds: number;
}

export interface SpotifyImportPlaylist {
  name: string;
  description: string;
  imageUrl: string;
  tracks: SpotifyImportTrack[];
  isTruncated: boolean;
}

export interface SpotifyPlaylistRequestOptions {
  fetcher?: typeof fetch;
  retryDelayMs?: number;
}
