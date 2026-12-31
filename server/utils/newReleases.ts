import type { ArtistListen, ReleaseItem, ReleaseSection } from '../types/newReleases.types';
import type { NewRelease } from '../../app/features/home/types/home.types';

const DAY_MS = 24 * 60 * 60 * 1000;
const RELEASE_WINDOW_DAYS = 90;
const MIN_ARTIST_PLAYS = 3;
const MAX_ARTISTS = 15;
const MAX_ITEMS_PER_SECTION = 3;
const MAX_RELEASES = 24;
const ARTIST_SEPARATOR = /,\s*|\s+feat\.?\s+|\s+ft\.?\s+|\s+&\s+/i;
const TOPIC_SUFFIX = /\s*-\s*(topic|téma)$/i;

export function getPrimaryArtist(artist: string): string {
  return (artist.split(ARTIST_SEPARATOR)[0] ?? '').replace(TOPIC_SUFFIX, '').trim();
}

export function normalizeArtist(name: string): string {
  return getPrimaryArtist(name).toLowerCase();
}

export function pickTopArtists(listens: ArtistListen[]): string[] {
  const totals = new Map<string, ArtistListen>();
  for (const { artist, plays } of listens) {
    const name = getPrimaryArtist(artist);
    const key = name.toLowerCase();
    if (!key || key === 'unknown') continue;
    const known = totals.get(key);
    totals.set(key, { artist: known?.artist ?? name, plays: (known?.plays ?? 0) + plays });
  }
  return [...totals.values()]
    .filter(({ plays }) => plays >= MIN_ARTIST_PLAYS)
    .sort((a, b) => b.plays - a.plays)
    .slice(0, MAX_ARTISTS)
    .map(({ artist }) => artist);
}

export function getReleaseWindowStart(now: number): number {
  return now - RELEASE_WINDOW_DAYS * DAY_MS;
}

export function pickRecentItems(sections: ReleaseSection[], now: number): ReleaseItem[][] {
  const firstYear = new Date(getReleaseWindowStart(now)).getUTCFullYear();
  return sections.map(({ contents }) =>
    (contents ?? [])
      .filter((item) => item.item_type === 'album' && Number(item.year) >= firstYear)
      .slice(0, MAX_ITEMS_PER_SECTION)
  );
}

export function pickSampleIds(ids: string[]): string[] {
  const middle = ids[Math.floor(ids.length / 2)];
  return [...new Set([ids[0], ids[1], middle, ids.at(-1)])].filter(
    (id): id is string => id !== undefined
  );
}

export function readPublishDate(microformat: unknown): string | null {
  const match = /"publishDate":"([^"]+)"/.exec(JSON.stringify(microformat ?? null));
  const time = Date.parse(match?.[1] ?? '');
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

export function arrangeReleases(releases: NewRelease[], now: number): NewRelease[] {
  const windowStart = getReleaseWindowStart(now);
  const byId = new Map(releases.map((release) => [release.id, release]));
  return [...byId.values()]
    .filter(({ releasedAt }) => {
      const time = Date.parse(releasedAt);
      return time >= windowStart && time <= now;
    })
    .sort((a, b) => b.releasedAt.localeCompare(a.releasedAt))
    .slice(0, MAX_RELEASES);
}

export async function mapInBatches<T, R>(
  items: T[],
  batchSize: number,
  run: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  for (let start = 0; start < items.length; start += batchSize) {
    results.push(...(await Promise.all(items.slice(start, start + batchSize).map(run))));
  }
  return results;
}
