import { describe, expect, it } from 'vitest';

import {
  arrangeReleases,
  mapInBatches,
  pickRecentItems,
  pickSampleIds,
  pickTopArtists,
  readPublishDate
} from '../../server/utils/newReleases';

import type { NewRelease } from '../../app/features/home/types/home.types';

const NOW = Date.parse('2027-02-01T12:00:00Z');

function release(id: string, releasedAt: string): NewRelease {
  return { id, type: 'album', title: id, artist: 'A', thumbnailUrl: '', releasedAt };
}

describe('new releases', () => {
  it('adds up plays under the main artist and leaves out rarely played ones', () => {
    expect(
      pickTopArtists([
        { artist: 'Desh, Azahriah', plays: 2 },
        { artist: 'Azahriah', plays: 9 },
        { artist: 'DESH', plays: 2 },
        { artist: 'Azahriah - Topic', plays: 3 },
        { artist: 'Once', plays: 1 },
        { artist: 'Unknown', plays: 50 }
      ])
    ).toEqual(['Azahriah', 'Desh']);
  });

  it('looks at last year too when the window reaches back over new year', () => {
    const contents = ['2027', '2026', '2025'].map((year) => ({
      id: year,
      item_type: 'album',
      year
    }));
    expect(pickRecentItems([{ contents }, {}], NOW)).toEqual([contents.slice(0, 2), []]);
  });

  it('checks tracks across the whole album', () => {
    expect(pickSampleIds(['a', 'b', 'c', 'd', 'e'])).toEqual(['a', 'b', 'c', 'e']);
    expect(pickSampleIds(['a'])).toEqual(['a']);
    expect(pickSampleIds([])).toEqual([]);
  });

  it('reads the release date and survives a missing one', () => {
    const microformat = { renderer: { publishDate: '2027-01-15T09:00:00-08:00' } };
    expect(readPublishDate(microformat)).toBe('2027-01-15T17:00:00.000Z');
    expect(readPublishDate(undefined)).toBeNull();
  });

  it('keeps recent releases once, newest first', () => {
    const releases = [
      release('old', '2026-09-01T00:00:00.000Z'),
      release('first', '2027-01-02T00:00:00.000Z'),
      release('second', '2027-01-20T00:00:00.000Z'),
      release('first', '2027-01-02T00:00:00.000Z'),
      release('future', '2027-02-10T00:00:00.000Z')
    ];
    expect(arrangeReleases(releases, NOW).map(({ id }) => id)).toEqual(['second', 'first']);
  });

  it('never runs more than one batch at a time', async () => {
    let running = 0;
    let peak = 0;
    const doubled = await mapInBatches([1, 2, 3, 4, 5], 2, async (value) => {
      peak = Math.max(peak, ++running);
      await Promise.resolve();
      running--;
      return value * 2;
    });
    expect(doubled).toEqual([2, 4, 6, 8, 10]);
    expect(peak).toBe(2);
  });
});
