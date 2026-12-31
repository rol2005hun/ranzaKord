import { describe, expect, it } from 'vitest';

import { parseRadioRequest, rankRadioTracks } from '../../server/utils/radioRanking';

import type { RadioTaste } from '../../server/types/radio.types';
import type { SearchResult } from '../../app/features/search/types/search.types';

function song(id: string, artist: string, title = id): SearchResult {
  return { id, type: 'song', title, artist, thumbnailUrl: '' };
}

function taste(changes: Partial<RadioTaste> = {}): RadioTaste {
  return { artistPlays: new Map(), tracks: new Map(), skippedArtists: [], ...changes };
}

const pool = [song('a', 'Anna'), song('b', 'Bela'), song('c', 'Cili'), song('d', 'Dani')];
const getIds = (tracks: SearchResult[]): string[] => tracks.map(({ id }) => id);

describe('radio ranking', () => {
  it('follows the similarity order when nothing is known about the listener', () => {
    expect(getIds(rankRadioTracks([pool], taste(), [], 10))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('lifts favorite artists and sinks skipped ones', () => {
    const known = taste({ artistPlays: new Map([['dani', 40]]), skippedArtists: ['Anna'] });
    const ids = getIds(rankRadioTracks([pool], known, [], 10));
    expect(ids.indexOf('d')).toBeLessThan(ids.indexOf('c'));
    expect(ids.at(-1)).toBe('a');
  });

  it('prefers songs that fit several recent ones and never repeats a song', () => {
    const second = [song('c', 'Cili'), song('b2', 'Bela', 'b (Live)')];
    const ids = getIds(rankRadioTracks([pool, second], taste(), ['d'], 10));
    expect(ids[0]).toBe('c');
    expect(ids).not.toContain('b2');
    expect(ids).not.toContain('d');
  });

  it('sinks songs that were skipped more often than played', () => {
    const known = taste({ tracks: new Map([['a', { playCount: 0, skipCount: 2 }]]) });
    expect(getIds(rankRadioTracks([pool], known, [], 10)).at(-1)).toBe('a');
  });

  it('does not play the same artist twice in a row', () => {
    const tracks = [song('a1', 'Anna'), song('a2', 'Anna'), song('a3', 'Anna'), ...pool.slice(1)];
    const artists = rankRadioTracks([tracks], taste(), [], 10).map(({ artist }) => artist);
    expect(artists).toHaveLength(6);
    expect(artists.some((artist, index) => artist === artists[index + 1])).toBe(false);
  });

  it('reads only valid requests', () => {
    expect(parseRadioRequest({ seedIds: ['ok', 'b/ad', 5], excludeIds: 'x' })).toEqual({
      seedIds: ['ok'],
      excludeIds: [],
      skippedArtists: []
    });
    expect(parseRadioRequest({ seedIds: [] })).toBeNull();
    expect(parseRadioRequest(null)).toBeNull();
  });
});
