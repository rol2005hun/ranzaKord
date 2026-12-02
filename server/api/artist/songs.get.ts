import { createHash } from 'node:crypto';
import { Parser } from 'youtubei.js';

import type { SearchResult } from '../../../app/features/search/types/search.types';

export default defineCachedEventHandler(
  async (event) => {
    const query = getQuery(event);
    const q = query['q'] as string | undefined;
    const artistId = query['artistId'] as string | undefined;
    const continuation = query['continuation'] as string | undefined;

    const { t } = useServerTranslation(event);

    if (!q && !artistId && !continuation) {
      throw createError({ statusCode: 400, message: t('search.errors.missingQuery') });
    }

    const innertube = await createInnertube(false);

    type YTItem = {
      id?: string;
      browse_id?: string;
      endpoint?: {
        payload?: { videoId?: string; browseId?: string };
        metadata?: { pageType?: string };
      };
      title?: { toString: () => string };
      name?: { toString: () => string };
      type?: string;
      item_type?: string;
      authors?: Array<{ name?: string; channel_id?: string }>;
      artists?: Array<{ name?: string; channel_id?: string }>;
      author?: { name?: string; channel_id?: string } | string | { toString: () => string };
      thumbnails?: Array<{ url: string; width?: number }>;
      thumbnail?: { contents?: Array<{ url: string; width?: number }> };
      duration?: { seconds?: number } | number;
      fixed_columns?: Array<{
        title?: {
          toString?: () => string;
          runs?: Array<{ text?: string }>;
        };
      }>;
      flex_columns?: Array<{
        title?: {
          toString?: () => string;
          runs?: Array<{
            text?: string;
            endpoint?: {
              payload?: { videoId?: string; browseId?: string };
              metadata?: { pageType?: string };
            };
          }>;
        };
      }>;
    };

    const parseItem = (rawItem: unknown): SearchResult | null => {
      const item = rawItem as YTItem;
      const id =
        item.id ||
        item.browse_id ||
        item.endpoint?.payload?.videoId ||
        item.flex_columns?.[0]?.title?.runs?.[0]?.endpoint?.payload?.videoId;
      if (!id || typeof id !== 'string') return null;

      const title = item.title?.toString() || item.name?.toString() || '';
      if (!title) return null;

      let artistName = '';
      let artists: Array<{ name: string; id?: string }> = [];

      const extItem = item as unknown as {
        author?: { name?: string; channel_id?: string } | string | { toString: () => string };
      };
      const authorObj = extItem.author;

      if (
        item.authors &&
        Array.isArray(item.authors) &&
        item.authors.length > 0 &&
        item.authors[0]?.name
      ) {
        artists = item.authors.map((a) => ({ name: a.name || '', id: a.channel_id }));
        artistName = artists.map((a) => a.name).join(', ');
      } else if (
        item.artists &&
        Array.isArray(item.artists) &&
        item.artists.length > 0 &&
        item.artists[0]?.name
      ) {
        artists = item.artists.map((a) => ({ name: a.name || '', id: a.channel_id }));
        artistName = artists.map((a) => a.name).join(', ');
      } else if (typeof authorObj === 'object' && authorObj && 'name' in authorObj) {
        artistName = authorObj.name || '';
      } else if (
        authorObj &&
        typeof authorObj.toString === 'function' &&
        authorObj.toString() !== '[object Object]'
      ) {
        artistName = authorObj.toString();
      }

      let artistId: string | undefined = undefined;
      if (item.artists?.[0]?.channel_id) {
        artistId = item.artists[0].channel_id;
      } else if (item.authors?.[0]?.channel_id) {
        artistId = item.authors[0].channel_id;
      } else if (item.flex_columns?.[1]?.title?.runs) {
        for (const run of item.flex_columns[1].title.runs) {
          const pageType = run.endpoint?.metadata?.pageType;
          if (
            pageType === 'MUSIC_PAGE_TYPE_ARTIST' ||
            pageType === 'MUSIC_PAGE_TYPE_USER_CHANNEL'
          ) {
            if (!artistId) artistId = run.endpoint?.payload?.browseId;
            if (run.text && run.endpoint?.payload?.browseId) {
              artists.push({ name: run.text, id: run.endpoint?.payload?.browseId });
            }
          }
        }
        if (artists.length > 0 && !artistName) {
          artistName = artists.map((a) => a.name).join(', ');
        }
        if (!artistName) {
          const rawText = item.flex_columns[1].title.runs
            .map((r: { text?: string }) => r.text || '')
            .join('');
          const parts = rawText.split('•').map((s: string) => s.trim());
          const firstPart = parts[0];
          const secondPart = parts[1];
          if (
            parts.length > 1 &&
            firstPart &&
            (firstPart.toLowerCase() === 'song' || firstPart.toLowerCase() === 'zene')
          ) {
            artistName = secondPart || '';
          } else if (parts.length > 0 && firstPart) {
            artistName = firstPart;
          }
        }
      }

      let thumbnail = '';
      const thumbs = item.thumbnails || item.thumbnail?.contents;
      if (Array.isArray(thumbs) && thumbs.length > 0) {
        thumbnail = thumbs.sort((a, b) => (b.width || 0) - (a.width || 0))[0]?.url || '';
      }

      let duration = 0;
      if (
        item.duration &&
        typeof item.duration === 'object' &&
        'seconds' in item.duration &&
        item.duration.seconds
      ) {
        duration = item.duration.seconds;
      } else if (typeof item.duration === 'number') {
        duration = item.duration;
      }

      const parseDurationText = (raw: string): number => {
        const match = raw.match(/\b(\d+:)?(\d+):(\d{2})\b/);
        if (!match) return 0;
        const parts = match[0].split(':').map((p) => parseInt(p, 10));
        if (parts.length === 2) {
          return (parts[0] || 0) * 60 + (parts[1] || 0);
        }
        if (parts.length === 3) {
          return (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
        }
        return 0;
      };

      let plays = '';
      const columns = [...(item.flex_columns || []), ...(item.fixed_columns || [])];
      for (const col of columns) {
        const fullText =
          col.title?.runs?.map((r: { text?: string }) => r.text || '').join('') ||
          (typeof col.title?.toString === 'function' ? col.title.toString() : '');
        const segments = fullText
          .split('•')
          .map((s: string) => s.trim())
          .filter(Boolean);

        for (const seg of segments) {
          if (
            seg.toLowerCase().includes('play') ||
            seg.toLowerCase().includes('megtekintés') ||
            seg.match(/^\d+[KMB]\s/)
          ) {
            plays = seg;
          } else if (!duration) {
            const parsedDur = parseDurationText(seg);
            if (parsedDur > 0) {
              duration = parsedDur;
            }
          }
        }
      }

      return {
        id,
        type: 'song',
        title,
        artist: artistName,
        artists: artists.length > 0 ? artists : undefined,
        artistId,
        thumbnailUrl: thumbnail,
        durationSeconds: duration,
        plays
      };
    };

    const items: SearchResult[] = [];
    const seenKeys = new Set<string>();
    const pushUnique = (item: SearchResult | null) => {
      if (!item) return;
      const key =
        item.durationSeconds && item.durationSeconds > 0
          ? `${item.title.trim().toLowerCase()}|${item.durationSeconds}`
          : `${item.title.trim().toLowerCase()}|${item.artist.trim().toLowerCase()}`;
      if (seenKeys.has(item.id) || seenKeys.has(key)) return;
      seenKeys.add(item.id);
      seenKeys.add(key);
      items.push(item);
    };
    let nextContinuation: string | undefined = undefined;

    try {
      if (continuation) {
        const decodedContinuation = decodeURIComponent(continuation);
        const response = await innertube.actions.execute('/search', {
          continuation: decodedContinuation,
          client: 'YTMUSIC'
        });

        type ContinuationContents = {
          contents?: unknown[];
          continuation?: string;
        };

        const parsed = Parser.parseResponse(response.data);
        const contents = parsed.continuation_contents as ContinuationContents | undefined;
        if (contents?.contents) {
          for (const item of contents.contents) {
            pushUnique(parseItem(item));
          }
        }
        nextContinuation = contents?.continuation || undefined;
      } else {
        if (artistId && artistId.startsWith('UC')) {
          try {
            const artist = await innertube.music.getArtist(artistId);
            if (typeof artist.getAllSongs === 'function') {
              const allSongsShelf = await artist.getAllSongs();
              if (allSongsShelf?.contents && Array.isArray(allSongsShelf.contents)) {
                for (const item of allSongsShelf.contents) {
                  pushUnique(parseItem(item));
                }
              }
            }
          } catch {
            void 0;
          }
        }

        if (items.length === 0 && q) {
          type ShelfItem = {
            type: string;
            contents?: unknown[];
            continuation?: string;
          };

          const results = await innertube.music.search(q.trim(), { type: 'song' });
          const shelf = results.contents?.find((c) => (c as ShelfItem).type === 'MusicShelf') as
            ShelfItem | undefined;

          if (shelf?.contents) {
            for (const item of shelf.contents) {
              pushUnique(parseItem(item));
            }
          }
          nextContinuation = shelf?.continuation || undefined;
        }
      }

      return {
        items,
        continuation: nextContinuation
      };
    } catch (error: unknown) {
      console.error('artist/songs.get.ts error:', error);
      throw createError({
        statusCode: 500,
        message: 'Failed to fetch artist songs.'
      });
    }
  },
  {
    maxAge: 60 * 60 * 12,
    name: 'artist-songs',
    getKey: (event) => {
      const query = getQuery(event);
      const rawKey = `${query['artistId'] || 'none'}-${query['q'] || 'none'}-${query['continuation'] || 'none'}`;
      return createHash('sha256').update(rawKey).digest('hex').slice(0, 32);
    }
  }
);
