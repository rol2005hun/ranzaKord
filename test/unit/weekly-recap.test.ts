import { describe, expect, it } from 'vitest';

import {
  getLastWeek,
  getPreviousWeek,
  pickDiscovery,
  pickTopTrack,
  rankArtists
} from '../../server/utils/weeklyRecap';

const listens = [
  { trackId: 'a', artist: 'Anna', seconds: 500, plays: 3 },
  { trackId: 'b', artist: 'Bela, Anna', seconds: 900, plays: 4 },
  { trackId: 'c', artist: 'Anna', seconds: 200, plays: 2 },
  { trackId: 'd', artist: 'Unknown', seconds: 200, plays: 9 },
  { trackId: 'e', artist: 'Cili', seconds: 5, plays: 0 }
];

describe('weekly recap', () => {
  it('covers the last whole week from Monday to Sunday', () => {
    const week = { from: '2026-12-21', to: '2026-12-27' };
    expect(getLastWeek('2026-12-28', 1)).toEqual(week);
    expect(getLastWeek('2026-12-31', 4)).toEqual(week);
    expect(getLastWeek('2027-01-03', 0)).toEqual(week);
    expect(getPreviousWeek(week)).toEqual({ from: '2026-12-14', to: '2026-12-20' });
  });

  it('adds up songs of the same artist', () => {
    expect(rankArtists(listens)).toEqual([
      { name: 'Anna', plays: 5 },
      { name: 'Bela', plays: 4 }
    ]);
  });

  it('finds the most played artist who was never heard before', () => {
    const artists = rankArtists(listens);
    expect(pickDiscovery(artists, ['ANNA'])).toEqual({ name: 'Bela', plays: 4 });
    expect(pickDiscovery(artists, ['Anna', 'Bela feat. X'])).toBeNull();
    expect(pickDiscovery(artists, [])).toBeNull();
  });

  it('picks the most played song', () => {
    expect(pickTopTrack(listens.slice(0, 3))?.trackId).toBe('b');
    expect(pickTopTrack([])).toBeNull();
  });
});
