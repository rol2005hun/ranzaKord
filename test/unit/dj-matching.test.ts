import { describe, expect, it } from 'vitest';

import {
  alignToBeat,
  areKeysClose,
  getBeat,
  getMatch,
  getSyncTempo,
  sortByMatch
} from '../../app/features/dj/utils/matching';
import { getClockPosition } from '../../app/features/dj/utils/playClock';

import type { CrateItem, MatchLevel } from '../../app/features/dj/types/dj.types';

describe('matching', () => {
  it('finds the tempo change needed to follow another track', () => {
    expect(getSyncTempo(124, 122)).toBeCloseTo(-1.61, 2);
    expect(getSyncTempo(87, 174)).toBeCloseTo(0);
    expect(getSyncTempo(98, 122)).toBeNull();
  });

  it('knows neighbours on the key wheel', () => {
    expect(areKeysClose('8A', '8B')).toBe(true);
    expect(areKeysClose('12A', '1A')).toBe(true);
    expect(areKeysClose('8A', '9B')).toBe(false);
    expect(areKeysClose('8A', '')).toBe(false);
  });

  it('rates candidates', () => {
    const live = { bpm: 122, firstBeat: 0, key: '8A' };
    expect(getMatch({ bpm: 124, firstBeat: 0, key: '9A' }, live)).toBe('perfect');
    expect(getMatch({ bpm: 124, firstBeat: 0, key: '3A' }, live)).toBe('tempo');
    expect(getMatch({ bpm: 98, firstBeat: 0, key: '8B' }, live)).toBe('key');
    expect(getMatch({ bpm: 98, firstBeat: 0, key: '2A' }, live)).toBe('none');
    expect(getMatch(null, live)).toBe('unknown');
  });

  it('puts the best matches first and keeps the order of equals', () => {
    const create = (videoId: string, match: MatchLevel): CrateItem =>
      ({ track: { videoId }, features: null, match }) as CrateItem;
    const items = [create('1', 'none'), create('2', 'unknown'), create('3', 'perfect')];
    const sorted = sortByMatch([...items, create('4', 'perfect')]);
    expect(sorted.map(({ track }) => track.videoId)).toEqual(['3', '4', '2', '1']);
  });

  it('moves a track onto the beat of the other with the smallest step', () => {
    const own = { bpm: 124, firstBeat: 0.3 };
    const other = { bpm: 122, firstBeat: 0.1 };
    for (const position of [0, 0.2, 31.3, 90]) {
      const aligned = alignToBeat(position, own, 61.5, other);
      const difference = getBeat(aligned, own) - getBeat(61.5, other);
      expect(difference - Math.round(difference)).toBeCloseTo(0, 6);
      expect(aligned).toBeGreaterThanOrEqual(0);
      expect(Math.abs(aligned - position)).toBeLessThanOrEqual(60 / own.bpm);
    }
  });
});

describe('getClockPosition', () => {
  it('follows the rate and wraps inside a loop', () => {
    const clock = { startedAt: 10, offset: 4, rate: 1.05, loop: null };
    expect(getClockPosition(clock, 12, true)).toBeCloseTo(6.1);
    expect(getClockPosition(clock, 12, false)).toBe(4);
    expect(getClockPosition(clock, 9, true)).toBe(4);
    const looped = { ...clock, rate: 1, loop: { start: 4, end: 6 } };
    expect(getClockPosition(looped, 15, true)).toBeCloseTo(5);
  });
});
