import { describe, expect, it } from 'vitest';

import { excludeLaterListening, getTrackedSince } from '../../server/utils/listenHistory';

import type { YearTrackStat } from '../../server/types/listenHistory.types';

describe('getTrackedSince', () => {
  const keys = ['2026-12-09', '2026-12-06', '2026-12-30'];

  it('returns the first detailed day when songs were played before it', () => {
    expect(getTrackedSince(keys, [new Date('2026-07-10'), undefined])).toBe('2026-12-06');
  });

  it('returns nothing when the details cover every play', () => {
    expect(getTrackedSince(keys, [new Date('2026-12-06T09:00:00Z')])).toBeNull();
    expect(getTrackedSince([], [new Date('2026-07-10')])).toBeNull();
  });
});

describe('excludeLaterListening', () => {
  const stat: YearTrackStat = {
    userId: 'u1',
    trackId: 't1',
    playCount: 10,
    totalListening: 1000,
    skipCount: 2,
    title: 'Song',
    artist: 'Artist',
    durationSeconds: 100
  };

  it('keeps the plays of the year when the song was played again later', () => {
    const later = { userId: 'u1', trackId: 't1', playCount: 3, totalListening: 300, skipCount: 1 };
    expect(excludeLaterListening([stat], [later])).toEqual([
      { ...stat, playCount: 7, totalListening: 700, skipCount: 1 }
    ]);
  });

  it('drops songs that were only played later', () => {
    const later = {
      userId: 'u1',
      trackId: 't1',
      playCount: 10,
      totalListening: 1000,
      skipCount: 2
    };
    expect(excludeLaterListening([stat], [later])).toEqual([]);
  });

  it('does not mix the listeners of the same song', () => {
    const later = { userId: 'u2', trackId: 't1', playCount: 3, totalListening: 300, skipCount: 1 };
    expect(excludeLaterListening([stat], [later])).toEqual([stat]);
  });
});
