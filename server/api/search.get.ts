import { resolveUserRank } from '#shared/utils/rank';

import { UserModel } from '../models/User';
import { escapeRegExp } from '../utils/origin';
import { useAppSession } from '../utils/session';

import type {
  CategorizedSearchResults,
  SearchResult,
  SearchResultType
} from '../../app/features/search/types/search.types';

type MusicCategory = 'song' | 'video' | 'artist' | 'album';

const OVERVIEW_CATEGORIES: MusicCategory[] = ['song', 'video', 'artist', 'album'];
const PODCAST_TYPES = ['podcast_show', 'non_music_track'];
const CATEGORY_PAGES = 2;
const MAX_SONGS = 10;
const MAX_VIDEOS = 6;
const MAX_CARDS = 20;

function getUnique(items: SearchResult[]): SearchResult[] {
  return [...new Map(items.map((item) => [item.id, item])).values()];
}

export default defineEventHandler(
  async (event): Promise<CategorizedSearchResults | SearchResult[]> => {
    const query = getQuery(event);
    const q = query['q'] as string | undefined;
    const type = query['type'] as string | undefined;
    const isFull = query['full'] === '1';

    const session = await useAppSession(event);
    const currentUserSub = session.data?.user?.sub;

    const { t } = useServerTranslation(event);

    if (!q) {
      throw createError({ statusCode: 400, message: t('search.errors.missingQuery') });
    }

    const innertube = await createInnertube(false);

    type YTItem = {
      id?: string;
      browse_id?: string;
      endpoint?: {
        payload?: {
          videoId?: string;
          browseId?: string;
          browseEndpointContextSupportedConfigs?: {
            browseEndpointContextMusicConfig?: { pageType?: string };
          };
        };
        metadata?: { pageType?: string };
      };
      title?: { toString: () => string };
      name?: { toString: () => string };
      type?: string;
      item_type?: string;
      authors?: Array<{ name?: string; channel_id?: string }>;
      artists?: Array<{ name?: string; channel_id?: string }>;
      author?:
        | { toString: () => string; name?: string; channel_id?: string }
        | Array<{ name?: string; channel_id?: string }>
        | string;
      subtitle?: { toString: () => string; name?: string } | Array<{ name?: string }> | string;
      thumbnails?: Array<{ url: string; width?: number }>;
      thumbnail?: { contents?: Array<{ url: string; width?: number }> };
      duration?: { seconds?: number } | number;
      flex_columns?: Array<{
        title?: {
          runs?: Array<{
            text?: string;
            endpoint?: {
              payload?: { videoId?: string; browseId?: string };
              metadata?: { pageType?: string };
            };
          }>;
        };
      }>;
      menu?: {
        items?: Array<{
          text?: { toString?: () => string };
          endpoint?: {
            payload?: { browseId?: string };
          };
        }>;
      };
    };

    const parseItem = (
      rawItem: unknown,
      forceType?: SearchResultType,
      fallbackArtist?: { name: string; id?: string }
    ): SearchResult | null => {
      const item = rawItem as YTItem;
      if (PODCAST_TYPES.includes(item.item_type ?? '')) return null;
      const id =
        item.id ||
        item.browse_id ||
        item.endpoint?.payload?.videoId ||
        item.endpoint?.payload?.browseId ||
        item.flex_columns?.[0]?.title?.runs?.[0]?.endpoint?.payload?.videoId;
      if (!id || typeof id !== 'string') return null;

      const title = item.title?.toString() || item.name?.toString() || '';
      if (!title) return null;

      const browsePage =
        item.endpoint?.payload?.browseEndpointContextSupportedConfigs
          ?.browseEndpointContextMusicConfig?.pageType;
      let parsedType: SearchResultType = forceType || 'song';
      if (!forceType) {
        const isArtist =
          item.type === 'MusicArtist' ||
          item.item_type === 'artist' ||
          item.endpoint?.metadata?.pageType === 'MUSIC_PAGE_TYPE_ARTIST' ||
          item.endpoint?.metadata?.pageType === 'MUSIC_PAGE_TYPE_USER_CHANNEL';
        const isAlbum =
          item.type === 'MusicAlbum' ||
          item.item_type === 'album' ||
          item.endpoint?.metadata?.pageType === 'MUSIC_PAGE_TYPE_ALBUM';
        const isPlaylist =
          item.type === 'MusicPlaylist' ||
          item.item_type === 'playlist' ||
          item.endpoint?.metadata?.pageType === 'MUSIC_PAGE_TYPE_PLAYLIST';
        const isSong =
          item.type === 'MusicSong' || item.item_type === 'song' || item.endpoint?.payload?.videoId;

        if (browsePage === 'MUSIC_PAGE_TYPE_USER_CHANNEL') parsedType = 'channel';
        else if (isArtist) parsedType = 'artist';
        else if (isAlbum) parsedType = 'album';
        else if (isPlaylist) parsedType = 'playlist';
        else if (item.item_type === 'video') parsedType = 'video';
        else if (isSong) parsedType = 'song';
      }

      if (parsedType === 'channel') {
        const images = [...(item.thumbnails ?? item.thumbnail?.contents ?? [])];
        const image = images.sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]?.url ?? '';
        return {
          id,
          type: 'channel',
          title,
          artist: '',
          thumbnailUrl: image.replace(/^\/\//, 'https://')
        };
      }

      let artistName = '';
      let artists: Array<{ name: string; id?: string }> = [];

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
      } else if (Array.isArray(item.author) && item.author[0]?.name) {
        artistName = item.author[0].name;
      } else if (
        item.author &&
        typeof item.author === 'object' &&
        'name' in item.author &&
        !Array.isArray(item.author)
      ) {
        artistName = item.author.name || '';
      } else if (
        item.author &&
        typeof item.author.toString === 'function' &&
        item.author.toString() !== '[object Object]'
      ) {
        artistName = item.author.toString();
      } else if (Array.isArray(item.subtitle) && item.subtitle[0]?.name) {
        artistName = item.subtitle[0].name;
      } else if (
        item.subtitle &&
        typeof item.subtitle === 'object' &&
        'name' in item.subtitle &&
        !Array.isArray(item.subtitle)
      ) {
        artistName = item.subtitle.name || '';
      } else if (
        item.subtitle &&
        typeof item.subtitle.toString === 'function' &&
        item.subtitle.toString() !== '[object Object]'
      ) {
        artistName = item.subtitle.toString();
      }

      if (artistName) {
        artistName = artistName.replace(/,([^\s])/g, ', $1').trim();
        if (/^\d+:\d{2}(?::\d{2})?$/.test(artistName)) {
          artistName = '';
        }
      }

      let artistId: string | undefined = undefined;
      if (item.artists?.[0]?.channel_id) {
        artistId = item.artists[0].channel_id;
      } else if (item.authors?.[0]?.channel_id) {
        artistId = item.authors[0].channel_id;
      } else if (
        item.author &&
        typeof item.author === 'object' &&
        'channel_id' in item.author &&
        !Array.isArray(item.author)
      ) {
        artistId = item.author.channel_id;
      } else if (item.flex_columns?.[1]?.title?.runs) {
        for (const run of item.flex_columns[1].title.runs) {
          const pageType = run.endpoint?.metadata?.pageType;
          if (
            pageType === 'MUSIC_PAGE_TYPE_ARTIST' ||
            pageType === 'MUSIC_PAGE_TYPE_USER_CHANNEL'
          ) {
            if (!artistId) artistId = run.endpoint?.payload?.browseId;
            if (run.text && run.endpoint?.payload?.browseId) {
              const id = run.endpoint?.payload?.browseId;
              if (id && !artists.find((a) => a.id === id)) {
                artists.push({ name: run.text, id });
              }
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
          const parts = rawText
            .split('•')
            .map((s: string) => s.trim())
            .filter(
              (s: string) =>
                Boolean(s) &&
                !/^\d+:\d{2}(?::\d{2})?$/.test(s) &&
                !/^(song|zene|dal|video|videó|single|ep|album|playlist|lejátszási lista)$/i.test(
                  s
                ) &&
                !/(plays|views|megtekintés|lejátszás|feliratkozó|subscribers)/i.test(s)
            );
          if (parts.length > 0 && parts[0]) {
            artistName = parts[0];
          }
        }
      }

      if (!artistId && item.menu?.items) {
        for (const menuItem of item.menu.items) {
          const menuText = menuItem.text?.toString?.().toLowerCase() || '';
          const browseId = menuItem.endpoint?.payload?.browseId;
          if (
            browseId &&
            browseId.startsWith('UC') &&
            (menuText.includes('artist') || menuText.includes('előadó'))
          ) {
            artistId = browseId;
            break;
          }
        }
      }

      if (!artistName && fallbackArtist?.name) {
        artistName = fallbackArtist.name;
        if (!artistId && fallbackArtist.id) {
          artistId = fallbackArtist.id;
        }
        if (artists.length === 0) {
          artists = [{ name: artistName, id: artistId }];
        }
      }

      let thumbnail = '';
      const thumbs =
        item.thumbnails ||
        item.thumbnail?.contents ||
        (item.thumbnail as { thumbnails?: Array<{ url: string; width?: number }> } | undefined)
          ?.thumbnails;
      if (Array.isArray(thumbs) && thumbs.length > 0) {
        const rawUrl = [...thumbs].sort((a, b) => (b.width || 0) - (a.width || 0))[0]?.url || '';
        thumbnail = rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl;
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
      } else if (typeof item.duration === 'string') {
        const parts = (item.duration as string).split(':').map(Number);
        if (parts.length === 2) duration = (parts[0] || 0) * 60 + (parts[1] || 0);
        else if (parts.length === 3)
          duration = (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
      }

      if (!duration && item.flex_columns) {
        for (const col of item.flex_columns) {
          const text = col.title?.runs?.[0]?.text || col.title?.toString() || '';
          if (text.match(/^\d+:\d+/)) {
            const parts = text.split(':').map(Number);
            if (parts.length === 2) duration = (parts[0] || 0) * 60 + (parts[1] || 0);
            else if (parts.length === 3)
              duration = (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
            if (duration > 0) break;
          }
        }
      }

      return {
        id,
        type: parsedType,
        title,
        artist: artistName,
        artists: artists.length > 0 ? artists : undefined,
        artistId,
        albumId:
          typeof item.endpoint?.payload?.browseId === 'string'
            ? item.endpoint.payload.browseId
            : undefined,
        thumbnailUrl: thumbnail,
        durationSeconds: duration
      };
    };

    if (type === 'profile') {
      const escapedQuery = escapeRegExp(q.trim());
      const dbUsers = await UserModel.find({
        isPublicProfile: { $ne: false },
        sub: { $ne: currentUserSub },
        name: { $regex: escapedQuery, $options: 'i' }
      })
        .select('sub name picture roles')
        .limit(20)
        .lean();

      return dbUsers.map((u) => ({
        id: u.sub,
        type: 'profile',
        title: u.name,
        artist: '',
        thumbnailUrl: u.picture || '',
        rank: resolveUserRank(u.roles)
      }));
    }

    const searchCategory = async (
      category: MusicCategory,
      pageCount: number
    ): Promise<SearchResult[]> => {
      try {
        const results = await innertube.music.search(q.trim(), { type: category });
        const sections = (results.contents ?? []).flatMap((section) =>
          'contents' in section && Array.isArray(section.contents) ? [...section.contents] : []
        );
        const items = sections.flatMap((item) => parseItem(item, category) ?? []);
        if (pageCount > 1 && results.has_continuation) {
          const following = await results.getContinuation().catch(() => null);
          for (const item of following?.contents?.contents ?? []) {
            items.push(...[parseItem(item, category) ?? []].flat());
          }
        }
        return getUnique(items);
      } catch {
        return [];
      }
    };

    if (type === 'song' || type === 'video' || type === 'artist' || type === 'album') {
      return await searchCategory(type, isFull ? CATEGORY_PAGES : 1);
    }

    const response: CategorizedSearchResults = {
      songs: [],
      videos: [],
      artists: [],
      albums: [],
      channels: [],
      profiles: []
    };

    const escapedQuery = escapeRegExp(q.trim());
    const dbUsersPromise = UserModel.find({
      isPublicProfile: { $ne: false },
      sub: { $ne: currentUserSub },
      name: { $regex: escapedQuery, $options: 'i' }
    })
      .select('sub name picture roles')
      .limit(5)
      .lean()
      .catch(() => []);
    const categoriesPromise = Promise.all(
      OVERVIEW_CATEGORIES.map((category) => (isFull ? searchCategory(category, 1) : []))
    );

    const videos: SearchResult[] = [];
    const channels: SearchResult[] = [];

    try {
      const results = await innertube.music.search(q.trim());
      if (results.contents) {
        for (const section of results.contents) {
          const sectionTitle =
            (section as unknown as { title?: { toString: () => string } }).title
              ?.toString()
              ?.toLowerCase() || '';
          const cardSection = section as unknown as {
            type?: string;
            title?: { toString: () => string };
            on_tap?: { payload?: { browseId?: string } };
          };
          const cardBrowseId = cardSection.on_tap?.payload?.browseId;
          const fallbackArtist =
            cardSection.type === 'MusicCardShelf' &&
            cardSection.title?.toString() &&
            cardBrowseId?.startsWith('UC')
              ? { name: cardSection.title.toString(), id: cardBrowseId }
              : undefined;
          if (!('contents' in section) || !Array.isArray(section.contents)) continue;

          for (const item of section.contents) {
            let forcedType: SearchResultType | undefined;
            if (sectionTitle.includes('song') || sectionTitle.includes('dalok'))
              forcedType = 'song';
            else if (sectionTitle.includes('artist') || sectionTitle.includes('előadó'))
              forcedType = 'artist';
            else if (sectionTitle.includes('album') || sectionTitle.includes('albumok'))
              forcedType = 'album';
            else if (sectionTitle.includes('playlist') || sectionTitle.includes('lejátszási lista'))
              forcedType = 'playlist';

            const hasOwnType = Boolean((item as unknown as YTItem).item_type);
            const parsed = parseItem(item, hasOwnType ? undefined : forcedType, fallbackArtist);
            if (parsed) {
              if (sectionTitle.includes('top result') || sectionTitle.includes('legjobb találat')) {
                if (!response.topResult) response.topResult = parsed;
              } else if (parsed.type === 'song') {
                response.songs.push(parsed);
              } else if (parsed.type === 'video') {
                videos.push(parsed);
              } else if (parsed.type === 'channel') {
                channels.push(parsed);
              } else if (parsed.type === 'artist') {
                response.artists.push(parsed);
              } else if (parsed.type === 'album') {
                response.albums.push(parsed);
              } else if (parsed.type === 'playlist') {
                response.albums.push(parsed);
              }
            }
          }
        }
      }
    } catch {
      void 0;
    }

    const dbUsers = await dbUsersPromise;
    const [songs = [], moreVideos = [], artists = [], albums = []] = await categoriesPromise;

    response.profiles = dbUsers.map((u) => ({
      id: u.sub,
      type: 'profile',
      title: u.name,
      artist: 'ranzaKord Profil',
      thumbnailUrl: u.picture || '',
      rank: resolveUserRank(u.roles)
    }));

    response.songs = getUnique([...response.songs, ...songs]).slice(0, MAX_SONGS);
    response.channels = getUnique(channels);
    response.videos = getUnique([...videos, ...moreVideos]).slice(0, MAX_VIDEOS);
    response.artists = getUnique([...response.artists, ...artists]).slice(0, MAX_CARDS);
    response.albums = getUnique([...response.albums, ...albums]).slice(0, MAX_CARDS);

    if (!response.topResult && response.profiles.length > 0) {
      response.topResult = response.profiles[0];
    } else if (!response.topResult && response.songs.length > 0) {
      response.topResult = response.songs[0];
    } else if (!response.topResult) {
      response.topResult = response.videos[0];
    }

    return response;
  }
);
