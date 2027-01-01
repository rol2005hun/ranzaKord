import { createHash } from 'node:crypto';

import { getChannelVideos } from '../utils/channelVideos';

import type { ArtistDetail, SearchResult } from '../../app/features/search/types/search.types';

export default defineCachedEventHandler(
  async (event): Promise<ArtistDetail> => {
    const query = getQuery(event);
    const id = query['id'] as string | undefined;
    const isChannel = query['channel'] === '1';

    const { t } = useServerTranslation(event);

    if (!id) {
      throw createError({ statusCode: 400, message: t('search.errors.missingArtistId') });
    }

    const innertube = await createInnertube(false);

    try {
      type YTHeader = {
        title?: { toString: () => string };
        description?: { toString: () => string };
      };

      type YTSection = {
        title?: { toString: () => string };
        header?: { title?: { toString: () => string } };
        contents?: Array<unknown>;
      };

      type YTItem = {
        id?: string;
        endpoint?: { payload?: { videoId?: string; browseId?: string } };
        title?: { toString: () => string };
        name?: { toString: () => string };
        authors?: Array<{ name?: string; channel_id?: string }>;
        thumbnails?: Array<{ url: string }>;
        duration?: { seconds?: number };
        type?: string;
        fixed_columns?: Array<{
          title?: { toString?: () => string; runs?: Array<{ text?: string }> };
        }>;
        flex_columns?: Array<{
          title?: { toString: () => string; runs?: Array<{ text: string }> };
        }>;
      };

      type ThumbCandidate = {
        thumbnails?: Array<{ url: string }>;
        foreground_thumbnails?: Array<{ url: string }>;
        foreground_thumbnail?:
          | Array<{ url: string }>
          | { contents?: Array<{ url: string }>; thumbnails?: Array<{ url: string }> };
        thumbnail?:
          | Array<{ url: string }>
          | { contents?: Array<{ url: string }>; thumbnails?: Array<{ url: string }> };
      };

      const normalizeThumbUrl = (url?: string): string => {
        if (!url) return '';
        return url.startsWith('//') ? `https:${url}` : url;
      };

      const extractThumb = (obj: unknown): string => {
        if (!obj || typeof obj !== 'object') return '';
        const t = obj as ThumbCandidate;
        const directThumb = Array.isArray(t.thumbnail)
          ? t.thumbnail[0]?.url
          : t.thumbnail?.contents?.[0]?.url || t.thumbnail?.thumbnails?.[0]?.url;
        const foregroundThumb = Array.isArray(t.foreground_thumbnail)
          ? t.foreground_thumbnail[0]?.url
          : t.foreground_thumbnail?.contents?.[0]?.url ||
            t.foreground_thumbnail?.thumbnails?.[0]?.url;
        return normalizeThumbUrl(
          t.thumbnails?.[0]?.url ||
            directThumb ||
            t.foreground_thumbnails?.[0]?.url ||
            foregroundThumb
        );
      };

      let targetBrowseId = id.trim();
      let fallbackSearchThumb = '';
      let fallbackChannelName = '';
      const isDirectBrowseId =
        targetBrowseId.startsWith('UC') ||
        targetBrowseId.startsWith('FEmusic_library_corpus_track_artists_');

      if (!isDirectBrowseId) {
        const cleanName = targetBrowseId.replace(/\s*-\s*(topic|téma)$/i, '').trim();
        fallbackChannelName = cleanName;
        try {
          const searchRes = await innertube.music.search(cleanName, { type: 'artist' });
          let exactMatchId: string | undefined;
          let exactMatchThumb = '';
          let firstMatchId: string | undefined;
          let firstMatchThumb = '';

          if (searchRes.contents) {
            for (const section of searchRes.contents) {
              if (!('contents' in section) || !Array.isArray(section.contents)) continue;
              for (const raw of section.contents) {
                const it = raw as YTItem;
                const foundId = it.id || it.endpoint?.payload?.browseId;
                if (!foundId || !foundId.startsWith('UC')) continue;
                const itemThumb = extractThumb(it);
                if (!firstMatchId) {
                  firstMatchId = foundId;
                  firstMatchThumb = itemThumb;
                }
                const itemName = (it.name?.toString() || it.title?.toString() || '').trim();
                if (itemName.toLowerCase() === cleanName.toLowerCase()) {
                  exactMatchId = foundId;
                  exactMatchThumb = itemThumb;
                  break;
                }
              }
              if (exactMatchId) break;
            }
          }
          if (exactMatchId) {
            targetBrowseId = exactMatchId;
            fallbackSearchThumb = exactMatchThumb || firstMatchThumb;
          } else if (firstMatchId) {
            targetBrowseId = firstMatchId;
            fallbackSearchThumb = firstMatchThumb;
          }
        } catch {
          void 0;
        }

        if (
          !targetBrowseId.startsWith('UC') &&
          !targetBrowseId.startsWith('FEmusic_library_corpus_track_artists_')
        ) {
          try {
            const ytSearch = await innertube.search(cleanName, { type: 'channel' });
            type YTChannelItem = {
              type?: string;
              id?: string;
              author?: { name?: string; thumbnails?: Array<{ url: string }> };
              thumbnails?: Array<{ url: string }>;
            };
            const channel = ytSearch.results?.find(
              (r) => (r as YTChannelItem).type === 'Channel'
            ) as YTChannelItem | undefined;
            if (channel?.id) {
              targetBrowseId = channel.id;
              fallbackChannelName = channel.author?.name?.trim() || cleanName;
              fallbackSearchThumb = normalizeThumbUrl(
                channel.author?.thumbnails?.[0]?.url || channel.thumbnails?.[0]?.url
              );
            }
          } catch {
            void 0;
          }
        }
      }

      if (
        !targetBrowseId.startsWith('UC') &&
        !targetBrowseId.startsWith('FEmusic_library_corpus_track_artists_')
      ) {
        return {
          id: targetBrowseId,
          name: fallbackChannelName || targetBrowseId,
          description: '',
          thumbnailUrl: fallbackSearchThumb,
          topSongs: [],
          albums: []
        };
      }

      let artist: Awaited<ReturnType<typeof innertube.music.getArtist>>;
      try {
        artist = await innertube.music.getArtist(targetBrowseId);
      } catch (err: unknown) {
        if (!isDirectBrowseId && fallbackChannelName) {
          return {
            id: targetBrowseId,
            name: fallbackChannelName,
            description: '',
            thumbnailUrl: fallbackSearchThumb,
            topSongs: [],
            albums: []
          };
        }
        throw err;
      }

      const header = artist.header as YTHeader | undefined;

      const name = header?.title?.toString() || 'Unknown Artist';
      let description = header?.description?.toString() || '';

      let thumbnailUrl = extractThumb(header);

      if (!thumbnailUrl) {
        const rawVisuals = (artist as unknown as { visuals?: { avatar?: Array<{ url: string }> } })
          ?.visuals;
        if (rawVisuals?.avatar?.[0]?.url) {
          thumbnailUrl = normalizeThumbUrl(rawVisuals.avatar[0].url);
        }
      }

      if (isChannel) {
        return {
          id: targetBrowseId,
          name,
          description,
          thumbnailUrl,
          topSongs: getChannelVideos(artist.sections ?? [], name, targetBrowseId),
          albums: []
        };
      }

      const topSongs: SearchResult[] = [];
      const albums: SearchResult[] = [];

      if (artist.sections) {
        for (const rawSection of artist.sections) {
          const section = rawSection as YTSection;
          const title = (
            section.title?.toString() ||
            section.header?.title?.toString() ||
            ''
          ).toLowerCase();

          if (
            title.includes('song') ||
            title.includes('dal') ||
            title.includes('top') ||
            title.includes('szám') ||
            title.includes('popular') ||
            title.includes('népszerű')
          ) {
            if (section.contents) {
              for (const rawItem of section.contents) {
                const item = rawItem as YTItem;
                const videoId = item.id || item.endpoint?.payload?.videoId;
                if (!videoId) continue;

                const trackTitle = item.title?.toString() || item.name?.toString() || '';
                const trackArtist = item.authors?.[0]?.name || name;
                const trackArtistId = item.authors?.[0]?.channel_id || id;
                const trackThumb = extractThumb(item);

                if (!thumbnailUrl && trackThumb) thumbnailUrl = trackThumb;

                let duration = 0;
                if (item.duration?.seconds) {
                  duration = item.duration.seconds;
                }

                let plays = '';
                const columns = [...(item.flex_columns || []), ...(item.fixed_columns || [])];
                for (const col of columns) {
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
                      seg.match(/^\d+[KMB]\s/)
                    ) {
                      plays = seg;
                    } else if (!duration) {
                      const durMatch = seg.match(/\b(\d+:)?(\d+):(\d{2})\b/);
                      if (durMatch) {
                        const parts = durMatch[0].split(':').map((p) => parseInt(p, 10));
                        if (parts.length === 2) {
                          duration = (parts[0] || 0) * 60 + (parts[1] || 0);
                        } else if (parts.length === 3) {
                          duration =
                            (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
                        }
                      }
                    }
                  }
                }

                topSongs.push({
                  id: videoId,
                  type: 'song',
                  title: trackTitle,
                  artist: trackArtist,
                  artistId: trackArtistId,
                  thumbnailUrl: trackThumb,
                  durationSeconds: duration,
                  plays
                });
              }
            }
          } else if (
            title.includes('album') ||
            title.includes('single') ||
            title.includes('kiadás') ||
            title.includes('kislemez') ||
            title.includes('ep')
          ) {
            if (section.contents) {
              for (const rawItem of section.contents) {
                const item = rawItem as YTItem;
                const browseId = item.id || item.endpoint?.payload?.browseId;
                if (!browseId) continue;

                const albumTitle = item.title?.toString() || item.name?.toString() || '';
                const albumThumb = extractThumb(item);

                if (!thumbnailUrl && albumThumb) thumbnailUrl = albumThumb;

                if (!albums.some((a) => a.id === browseId)) {
                  albums.push({
                    id: browseId,
                    type: 'album',
                    title: albumTitle,
                    artist: name,
                    thumbnailUrl: albumThumb
                  });
                }
              }
            }
          }
        }
      }

      if (topSongs.length === 0 && albums.length === 0 && name && name !== 'Unknown Artist') {
        try {
          const cleanName = name.replace(/\s*-\s*(topic|téma)$/i, '').trim();
          const searchRes = await innertube.music.search(cleanName, { type: 'artist' });
          let officialId = '';
          if (searchRes.contents) {
            for (const section of searchRes.contents) {
              if (!('contents' in section) || !Array.isArray(section.contents)) continue;
              for (const raw of section.contents) {
                const it = raw as YTItem;
                const foundId = it.id || it.endpoint?.payload?.browseId;
                if (foundId && foundId !== targetBrowseId) {
                  officialId = foundId;
                  break;
                }
              }
              if (officialId) break;
            }
          }
          if (officialId) {
            targetBrowseId = officialId;
            const officialArtist = await innertube.music.getArtist(officialId);
            const offHeader = officialArtist.header as YTHeader | undefined;
            if (offHeader) {
              const hThumb = extractThumb(offHeader);
              if (hThumb && !thumbnailUrl) thumbnailUrl = hThumb;
              if (offHeader.description?.toString() && !description) {
                description = offHeader.description.toString();
              }
            }

            if (officialArtist.sections) {
              for (const rawSection of officialArtist.sections) {
                const section = rawSection as YTSection;
                const secTitle = (
                  section.title?.toString() ||
                  section.header?.title?.toString() ||
                  ''
                ).toLowerCase();

                if (
                  secTitle.includes('song') ||
                  secTitle.includes('dal') ||
                  secTitle.includes('top') ||
                  secTitle.includes('szám') ||
                  secTitle.includes('popular') ||
                  secTitle.includes('népszerű')
                ) {
                  if (section.contents && topSongs.length === 0) {
                    for (const rawItem of section.contents) {
                      const item = rawItem as YTItem;
                      const videoId = item.id || item.endpoint?.payload?.videoId;
                      if (!videoId) continue;

                      const trackTitle = item.title?.toString() || item.name?.toString() || '';
                      const trackArtist = item.authors?.[0]?.name || name;
                      const trackArtistId = item.authors?.[0]?.channel_id || id;
                      const trackThumb = extractThumb(item);

                      if (!thumbnailUrl && trackThumb) thumbnailUrl = trackThumb;

                      let duration = 0;
                      if (item.duration?.seconds) {
                        duration = item.duration.seconds;
                      }

                      topSongs.push({
                        id: videoId,
                        type: 'song',
                        title: trackTitle,
                        artist: trackArtist,
                        artistId: trackArtistId,
                        thumbnailUrl: trackThumb,
                        durationSeconds: duration
                      });
                    }
                  }
                } else if (
                  secTitle.includes('album') ||
                  secTitle.includes('single') ||
                  secTitle.includes('kiadás') ||
                  secTitle.includes('kislemez') ||
                  secTitle.includes('ep')
                ) {
                  if (section.contents && albums.length === 0) {
                    for (const rawItem of section.contents) {
                      const item = rawItem as YTItem;
                      const browseId = item.id || item.endpoint?.payload?.browseId;
                      if (!browseId) continue;

                      const albumTitle = item.title?.toString() || item.name?.toString() || '';
                      const albumThumb = extractThumb(item);

                      if (!thumbnailUrl && albumThumb) thumbnailUrl = albumThumb;

                      if (!albums.some((a) => a.id === browseId)) {
                        albums.push({
                          id: browseId,
                          type: 'album',
                          title: albumTitle,
                          artist: name,
                          thumbnailUrl: albumThumb
                        });
                      }
                    }
                  }
                }
              }
            }
          }
        } catch {
          void 0;
        }
      }

      if (!thumbnailUrl && fallbackSearchThumb) {
        thumbnailUrl = fallbackSearchThumb;
      }

      if (!thumbnailUrl && name && name !== 'Unknown Artist') {
        try {
          const cleanName = name.replace(/\s*-\s*(topic|téma)$/i, '').trim();
          const searchRes = await innertube.music.search(cleanName, { type: 'artist' });
          if (searchRes.contents) {
            for (const section of searchRes.contents) {
              if (!('contents' in section) || !Array.isArray(section.contents)) continue;
              for (const raw of section.contents) {
                const itemThumb = extractThumb(raw);
                if (itemThumb) {
                  thumbnailUrl = itemThumb;
                  break;
                }
              }
              if (thumbnailUrl) break;
            }
          }
        } catch {
          void 0;
        }
      }

      return {
        id: targetBrowseId,
        name,
        description,
        thumbnailUrl,
        topSongs,
        albums
      };
    } catch (error: unknown) {
      console.error('artist.get.ts error:', error);
      throw createError({
        statusCode: 404,
        message: t('search.errors.fetchArtistFailed')
      });
    }
  },
  {
    maxAge: 60 * 60 * 12,
    name: 'artist-details',
    getKey: (event) => {
      const query = getQuery(event);
      return createHash('sha256')
        .update(`${query['id'] || 'none'}${query['channel'] === '1' ? '-channel' : ''}`)
        .digest('hex')
        .slice(0, 32);
    }
  }
);
