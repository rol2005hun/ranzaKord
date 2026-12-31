import { normalizeArtist } from './newReleases';

import type { RadioRequest, RadioTaste, ScoredTrack } from '../types/radio.types';
import type { SearchResult } from '../../app/features/search/types/search.types';

const TRACK_ID = /^[\w-]{1,64}$/;
const MAX_SEEDS = 3;
const MAX_EXCLUDED = 200;
const MAX_SKIPPED_ARTISTS = 30;
const MAX_NAME_LENGTH = 200;
const FAVORITE_ARTIST_PLAYS = 20;
const MAX_PER_ARTIST = 3;

const WEIGHTS = {
  repeatedHit: 0.35,
  artist: 0.45,
  likedTrack: 0.15,
  dislikedTrack: -1,
  skippedArtist: -0.6
};

function toStrings(value: unknown, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string').slice(-limit);
}

export function parseRadioRequest(body: unknown): RadioRequest | null {
  if (typeof body !== 'object' || body === null) return null;
  const { seedIds, excludeIds, skippedArtists } = body as Record<string, unknown>;
  const seeds = toStrings(seedIds, MAX_SEEDS).filter((id) => TRACK_ID.test(id));
  if (seeds.length === 0) return null;
  return {
    seedIds: [...new Set(seeds)],
    excludeIds: toStrings(excludeIds, MAX_EXCLUDED).filter((id) => TRACK_ID.test(id)),
    skippedArtists: toStrings(skippedArtists, MAX_SKIPPED_ARTISTS).map((name) =>
      name.slice(0, MAX_NAME_LENGTH)
    )
  };
}

function getSongKey({ title, artist }: SearchResult): string {
  const name = title
    .toLowerCase()
    .replace(/[([].*$/, '')
    .trim();
  return `${normalizeArtist(artist)}|${name || title.toLowerCase()}`;
}

function scoreTracks(pools: SearchResult[][], taste: RadioTaste): ScoredTrack[] {
  const scored = new Map<string, ScoredTrack>();
  for (const pool of pools) {
    pool.forEach((track, index) => {
      const key = getSongKey(track);
      const closeness = 1 - index / pool.length;
      const known = scored.get(key);
      if (known) {
        known.score = Math.max(known.score, closeness) + WEIGHTS.repeatedHit;
        return;
      }
      scored.set(key, { track, artist: normalizeArtist(track.artist), score: closeness });
    });
  }

  const skips = taste.skippedArtists.map(normalizeArtist);
  for (const item of scored.values()) {
    const plays = taste.artistPlays.get(item.artist) ?? 0;
    const history = taste.tracks.get(item.track.id);
    item.score += WEIGHTS.artist * Math.min(1, plays / FAVORITE_ARTIST_PLAYS);
    item.score += WEIGHTS.skippedArtist * skips.filter((name) => name === item.artist).length;
    if (history && history.skipCount > history.playCount) item.score += WEIGHTS.dislikedTrack;
    else if (history && history.playCount > 1) item.score += WEIGHTS.likedTrack;
  }
  return [...scored.values()].sort((a, b) => b.score - a.score);
}

export function rankRadioTracks(
  pools: SearchResult[][],
  taste: RadioTaste,
  excludeIds: string[],
  limit: number
): SearchResult[] {
  const excluded = new Set(excludeIds);
  const waiting = scoreTracks(pools, taste).filter(({ track }) => !excluded.has(track.id));
  const perArtist = new Map<string, number>();
  const picked: SearchResult[] = [];
  let previousArtist = '';

  while (picked.length < limit && waiting.length > 0) {
    const hasRoom = ({ artist }: ScoredTrack): boolean =>
      (perArtist.get(artist) ?? 0) < MAX_PER_ARTIST;
    let index = waiting.findIndex((item) => item.artist !== previousArtist && hasRoom(item));
    if (index < 0) index = waiting.findIndex((item) => item.artist !== previousArtist);
    const [next] = waiting.splice(Math.max(0, index), 1);
    if (!next) break;
    picked.push(next.track);
    perArtist.set(next.artist, (perArtist.get(next.artist) ?? 0) + 1);
    previousArtist = next.artist;
  }
  return picked;
}
