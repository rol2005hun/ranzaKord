import { describe, it, expect } from 'vitest';

import { getWrappedYear, isWrappedSeason } from '@/utils/wrapped';

describe('wrapped utils', () => {
  it('returns true only during January (Jan 1 to Jan 31)', () => {
    expect(isWrappedSeason(new Date(2026, 0, 1, 0, 0, 0))).toBe(true);
    expect(isWrappedSeason(new Date(2026, 0, 15, 12, 0, 0))).toBe(true);
    expect(isWrappedSeason(new Date(2026, 0, 31, 23, 59, 59))).toBe(true);
    expect(isWrappedSeason(new Date(2026, 1, 1, 0, 0, 0))).toBe(false);
    expect(isWrappedSeason(new Date(2026, 11, 31, 23, 59, 59))).toBe(false);
  });

  it('returns previous year in January and current year outside January', () => {
    expect(getWrappedYear(new Date(2026, 0, 1))).toBe(2025);
    expect(getWrappedYear(new Date(2027, 0, 15))).toBe(2026);
    expect(getWrappedYear(new Date(2026, 11, 2))).toBe(2026);
  });
});
