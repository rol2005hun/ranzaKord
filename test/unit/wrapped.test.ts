import { describe, expect, it } from 'vitest';

import {
  buildBars,
  getDifferenceFromAverage,
  getPeakHours,
  getPeakIndex,
  getPeakShare,
  getWrappedDate
} from '../../app/features/stats/utils/wrapped';
import { resizeImageUrl } from '../../app/utils/image';

describe('wrapped helpers', () => {
  it('scales bars to the largest value and marks the highlighted ones', () => {
    expect(buildBars([5, 10, 0], [1], ['a', 'b', 'c'])).toEqual([
      { key: 0, heightPercent: 50, isHighlighted: false, label: 'a' },
      { key: 1, heightPercent: 100, isHighlighted: true, label: 'b' },
      { key: 2, heightPercent: 0, isHighlighted: false, label: 'c' }
    ]);
  });

  it('has no peak without data', () => {
    expect(getPeakIndex([])).toBeNull();
    expect(getPeakIndex([0, 0])).toBeNull();
    expect(getPeakIndex([1, 4, 2])).toBe(1);
  });

  it('wraps the hours around midnight', () => {
    expect(getPeakHours(0)).toEqual([23, 0, 1]);
    expect(getPeakHours(23)).toEqual([22, 23, 0]);
  });

  it('computes the share of the peak hours', () => {
    const hourlyListenSeconds = new Array<number>(24).fill(0);
    hourlyListenSeconds[21] = 60;
    hourlyListenSeconds[22] = 20;
    hourlyListenSeconds[8] = 20;
    const rhythm = {
      longestStreakDays: 1,
      activeDaysCount: 1,
      timeOfDayPersona: null,
      peakDayOfWeek: null,
      hourlyListenSeconds
    };
    expect(getPeakShare({ ...rhythm, peakHour: 21 })).toBe(80);
    expect(getPeakShare({ ...rhythm, peakHour: null })).toBe(0);
  });

  it('compares with the average', () => {
    expect(getDifferenceFromAverage(250, 100)).toBe(150);
    expect(getDifferenceFromAverage(50, 100)).toBe(-50);
    expect(getDifferenceFromAverage(50, 0)).toBe(0);
  });

  it('reads date keys as local days', () => {
    expect(getWrappedDate('2026-03-14')?.getDate()).toBe(14);
    expect(getWrappedDate('unknown')).toBeNull();
  });
});

describe('resizeImageUrl', () => {
  it('asks Google for the wanted size and leaves other hosts alone', () => {
    expect(resizeImageUrl('https://lh3.googleusercontent.com/abc=w60-h60-l90-rj', 480)).toBe(
      'https://lh3.googleusercontent.com/abc=w480-h480-l90-rj'
    );
    expect(resizeImageUrl('https://i.ytimg.com/vi/abc/hq.jpg', 480)).toBe(
      'https://i.ytimg.com/vi/abc/hq.jpg'
    );
    expect(resizeImageUrl(undefined, 480)).toBeUndefined();
  });
});
