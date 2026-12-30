import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  extractSpotifyPlaylistId,
  fetchFullSpotifyPlaylist
} from '../../server/utils/spotifyPlaylist';

import type { SpotifyApiPlaylistItem } from '../../server/types/spotify.types';

const PLAYLIST_ID = '37i9dQZF1DX4sWSpwq3LiO';

function createItems(start: number, count: number): SpotifyApiPlaylistItem[] {
  return Array.from({ length: count }, (_, index) => ({
    track: {
      name: `Song ${start + index}`,
      duration_ms: 1500,
      artists: [{ name: 'First' }, { name: 'Second' }],
      album: {
        images: [
          { url: 'small', width: 64 },
          { url: 'medium', width: 300 }
        ]
      }
    }
  }));
}

function createPlaylistResponse(total: number, items: SpotifyApiPlaylistItem[]): Response {
  return Response.json({ name: 'Mix', images: [{ url: 'cover' }], tracks: { total, items } });
}

describe('extractSpotifyPlaylistId', () => {
  it('reads the id from playlist links', () => {
    expect(extractSpotifyPlaylistId(`https://open.spotify.com/playlist/${PLAYLIST_ID}?si=x`)).toBe(
      PLAYLIST_ID
    );
    expect(extractSpotifyPlaylistId('https://open.spotify.com/playlist/123')).toBeNull();
  });
});

describe('fetchFullSpotifyPlaylist', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads every page beyond the first 100 tracks', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(createPlaylistResponse(225, createItems(0, 100)))
      .mockResolvedValueOnce(Response.json({ items: createItems(100, 100) }))
      .mockResolvedValueOnce(Response.json({ items: createItems(200, 25) }));

    const result = await fetchFullSpotifyPlaylist(PLAYLIST_ID, 'key', {
      fetcher,
      retryDelayMs: 0
    });

    expect(result.tracks).toHaveLength(225);
    expect(result.isTruncated).toBe(false);
    expect(result.tracks[224]).toMatchObject({
      title: 'Song 224',
      artist: 'First, Second',
      durationSeconds: 2,
      thumbnailUrl: 'medium'
    });
    expect(String(fetcher.mock.calls[2]?.[0])).toContain('offset=200');
  });

  it('retries rate limited requests', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('', { status: 429 }))
      .mockResolvedValueOnce(createPlaylistResponse(1, createItems(0, 1)));

    const result = await fetchFullSpotifyPlaylist(PLAYLIST_ID, 'key', {
      fetcher,
      retryDelayMs: 0
    });

    expect(result.tracks).toHaveLength(1);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('keeps loaded tracks and flags truncation when a later page fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(createPlaylistResponse(150, createItems(0, 100)))
      .mockResolvedValueOnce(new Response('', { status: 500 }));

    const result = await fetchFullSpotifyPlaylist(PLAYLIST_ID, 'key', {
      fetcher,
      retryDelayMs: 0
    });

    expect(result.tracks).toHaveLength(100);
    expect(result.isTruncated).toBe(true);
  });

  it('skips unavailable entries without flagging truncation', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(createPlaylistResponse(2, [{ track: null }, ...createItems(0, 1)]));

    const result = await fetchFullSpotifyPlaylist(PLAYLIST_ID, 'key', {
      fetcher,
      retryDelayMs: 0
    });

    expect(result.tracks).toHaveLength(1);
    expect(result.isTruncated).toBe(false);
  });

  it('throws when the playlist itself cannot be loaded', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('', { status: 403 }));

    await expect(
      fetchFullSpotifyPlaylist(PLAYLIST_ID, 'key', { fetcher, retryDelayMs: 0 })
    ).rejects.toThrow('403');
  });
});
