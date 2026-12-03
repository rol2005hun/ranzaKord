import type { AlbumDetail, SearchResult } from '../../app/features/search/types/search.types';

export default defineCachedEventHandler(
  async (event): Promise<AlbumDetail> => {
    const query = getQuery(event);
    const id = query['id'] as string | undefined;

    const { t } = useServerTranslation(event);

    if (!id) {
      throw createError({ statusCode: 400, message: t('search.errors.missingAlbumId') });
    }

    const innertube = await createInnertube(false);

    try {
      const album = await innertube.music.getAlbum(id);

      function firstNonEmptyString(...values: Array<string | undefined>): string | undefined {
        return values.find((value) => typeof value === 'string' && value.trim().length > 0);
      }

      type YTHeader = {
        title?: { toString: () => string };
        author?: { name?: string; channel_id?: string };
        artists?: Array<{ name?: string; channel_id?: string }>;
        year?: string;
        thumbnails?: Array<{ url: string; width?: number }>;
        thumbnail?: { contents?: Array<{ url: string; width?: number }> };
        subtitle?: { toString: () => string };
        strapline_text_one?: {
          toString: () => string;
          runs?: Array<{ text?: string; endpoint?: { payload?: { browseId?: string } } }>;
        };
      };

      type YTItem = {
        id?: string;
        endpoint?: { payload?: { videoId?: string } };
        title?: { toString: () => string };
        name?: { toString: () => string };
        authors?: Array<{ name?: string; channel_id?: string }>;
        artists?: Array<{ name?: string; channel_id?: string }>;
        thumbnails?: Array<{ url: string }>;
        duration?: { seconds?: number };
        flex_columns?: Array<{
          title?: {
            toString?: () => string;
            runs?: Array<{
              text?: string;
              endpoint?: { payload?: { videoId?: string; browseId?: string } };
            }>;
          };
        }>;
      };

      const header = album.header as YTHeader | undefined;

      const title = header?.title?.toString() || 'Unknown Album';
      const artist =
        firstNonEmptyString(
          header?.author?.name,
          header?.artists?.[0]?.name,
          header?.strapline_text_one?.toString(),
          album.contents?.[0] ? (album.contents[0] as YTItem).authors?.[0]?.name : undefined
        ) || 'Unknown Artist';

      const albumArtistId =
        header?.author?.channel_id ||
        header?.artists?.[0]?.channel_id ||
        header?.strapline_text_one?.runs?.[0]?.endpoint?.payload?.browseId ||
        '';

      let year = header?.year || '';
      if (!year && header?.subtitle) {
        const sub = header.subtitle.toString();
        const match = sub.match(/\b(19|20)\d{2}\b/);
        if (match) year = match[0];
      }

      let thumbnailUrl = '';
      const thumbs = header?.thumbnails || header?.thumbnail?.contents;
      if (Array.isArray(thumbs) && thumbs.length > 0) {
        thumbnailUrl = thumbs.sort((a, b) => (b.width || 0) - (a.width || 0))[0]?.url || '';
      }

      const tracks: SearchResult[] = [];

      if (album.contents) {
        for (const rawItem of album.contents) {
          const item = rawItem as YTItem;
          const videoId =
            item.id ||
            item.endpoint?.payload?.videoId ||
            item.flex_columns?.[0]?.title?.runs?.[0]?.endpoint?.payload?.videoId;
          if (!videoId) continue;

          const trackTitle = item.title?.toString() || item.name?.toString() || '';
          const trackArtists = (item.artists || item.authors || [])
            .filter((a) => Boolean(a?.name))
            .map((a) => ({ name: a.name || '', id: a.channel_id }));
          const trackArtist =
            firstNonEmptyString(
              trackArtists.map((a) => a.name).join(', '),
              item.authors?.[0]?.name,
              header?.author?.name,
              artist
            ) || artist;
          const trackThumb = item.thumbnails?.[0]?.url || thumbnailUrl;
          const trackArtistId =
            item.artists?.[0]?.channel_id || item.authors?.[0]?.channel_id || albumArtistId;

          let plays = '';
          if (item.flex_columns) {
            for (const col of item.flex_columns) {
              const fullText =
                col.title?.runs?.map((r) => r.text || '').join('') ||
                (typeof col.title?.toString === 'function' ? col.title.toString() : '');
              const segments = fullText
                .split('•')
                .map((s) => s.trim())
                .filter(Boolean);
              for (const seg of segments) {
                if (
                  seg.toLowerCase().includes('play') ||
                  seg.toLowerCase().includes('megtekintés') ||
                  /^\d+[.,]?\d*[KMB]\b/i.test(seg)
                ) {
                  plays = seg;
                  break;
                }
              }
              if (plays) break;
            }
          }

          let duration = 0;
          if (item.duration?.seconds) {
            duration = item.duration.seconds;
          } else if (
            item.duration &&
            typeof item.duration === 'object' &&
            'text' in item.duration &&
            typeof (item.duration as { text?: string }).text === 'string'
          ) {
            const parts = (item.duration as { text: string }).text.split(':').map(Number);
            if (parts.length === 2) duration = (parts[0] || 0) * 60 + (parts[1] || 0);
            else if (parts.length === 3)
              duration = (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
          }

          tracks.push({
            id: videoId,
            type: 'song',
            title: trackTitle,
            artist: trackArtist,
            artists: trackArtists.length > 0 ? trackArtists : undefined,
            artistId: trackArtistId,
            thumbnailUrl: trackThumb,
            durationSeconds: duration,
            plays: plays || undefined
          });
        }
      }

      return {
        id,
        title,
        artist,
        thumbnailUrl,
        year,
        tracks
      };
    } catch {
      throw createError({ statusCode: 500, message: t('search.errors.fetchAlbumFailed') });
    }
  },
  {
    maxAge: 60 * 60 * 24, // Cache for 24 hours
    name: 'album-details',
    getKey: (event) => {
      const query = getQuery(event);
      return String(query['id'] || 'none');
    }
  }
);
