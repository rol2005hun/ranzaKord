import { describe, expect, it } from 'vitest';

import { getTrackedSince } from '../../server/utils/listenHistory';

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
