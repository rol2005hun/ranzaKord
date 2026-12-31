import { createInnertube } from './innertube';
import {
  getReleaseWindowStart,
  normalizeArtist,
  pickRecentItems,
  pickSampleIds,
  readPublishDate
} from './newReleases';

import type { NewRelease } from '../../app/features/home/types/home.types';
import type { ReleaseItem, ReleaseSection } from '../types/newReleases.types';

const RELEASES_MAX_AGE = 6 * 60 * 60;
const STATIC_MAX_AGE = 30 * 24 * 60 * 60;

function getThumbnail({ thumbnail }: ReleaseItem): string {
  const images = Array.isArray(thumbnail) ? thumbnail : thumbnail?.contents;
  return images?.[0]?.url ?? '';
}

const findArtistId = defineCachedFunction(
  async (name: string): Promise<string> => {
    const innertube = await createInnertube(false);
    const { contents } = await innertube.music.search(name, { type: 'artist' });
    const items = (contents ?? []).flatMap((section) =>
      'contents' in section && Array.isArray(section.contents) ? section.contents : []
    ) as Array<{ id?: string; name?: string; title?: { toString: () => string } }>;
    const match = items.find(
      ({ id, name: itemName, title }) =>
        id?.startsWith('UC') &&
        normalizeArtist(itemName ?? title?.toString() ?? '') === normalizeArtist(name)
    );
    return match?.id ?? '';
  },
  { maxAge: STATIC_MAX_AGE, name: 'release-artist-id', getKey: (name) => encodeURIComponent(name) }
);

const getReleaseDate = defineCachedFunction(
  async (albumId: string): Promise<string> => {
    const innertube = await createInnertube(false);
    const { contents } = await innertube.music.getAlbum(albumId);
    const trackIds = (contents ?? []).flatMap(({ id }) => (id ? [id] : []));
    const dates = await Promise.all(
      pickSampleIds(trackIds).map(async (videoId) => {
        const { data } = await innertube.actions.execute('/player', {
          videoId,
          client: 'YTMUSIC',
          parse: false
        });
        return readPublishDate((data as { microformat?: unknown }).microformat);
      })
    );
    const newest = dates
      .filter((date): date is string => date !== null)
      .sort()
      .at(-1);
    if (!newest) throw new Error(`Missing release date: ${albumId}`);
    return newest;
  },
  { maxAge: STATIC_MAX_AGE, name: 'release-date', getKey: (albumId) => albumId }
);

async function readShelf(
  items: ReleaseItem[],
  artist: string,
  artistId: string,
  windowStart: number
): Promise<NewRelease[]> {
  const releases: NewRelease[] = [];
  for (const item of items) {
    if (!item.id) continue;
    const releasedAt = await getReleaseDate(item.id).catch(() => null);
    if (!releasedAt) continue;
    if (Date.parse(releasedAt) < windowStart) break;
    releases.push({
      id: item.id,
      type: 'album',
      title: item.title?.toString() ?? '',
      artist,
      artistId,
      thumbnailUrl: getThumbnail(item),
      releasedAt
    });
  }
  return releases;
}

export const getArtistReleases = defineCachedFunction(
  async (name: string): Promise<NewRelease[]> => {
    const artistId = await findArtistId(name);
    if (!artistId) return [];
    const innertube = await createInnertube(false);
    const { sections } = await innertube.music.getArtist(artistId);
    const now = Date.now();
    const shelves = pickRecentItems((sections ?? []) as unknown as ReleaseSection[], now);
    const releases = await Promise.all(
      shelves.map((items) => readShelf(items, name, artistId, getReleaseWindowStart(now)))
    );
    return releases.flat();
  },
  { maxAge: RELEASES_MAX_AGE, name: 'artist-releases', getKey: (name) => encodeURIComponent(name) }
);
