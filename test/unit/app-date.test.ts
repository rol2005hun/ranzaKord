import { describe, expect, it } from 'vitest';

import { getAppDate, getAppYearStart } from '../../shared/utils/appDate';

describe('getAppDate', () => {
  it('starts the new year at midnight in Budapest', () => {
    expect(getAppDate(new Date('2026-12-31T22:59:59Z'))).toMatchObject({ year: 2026, month: 11 });
    expect(getAppDate(new Date('2026-12-31T23:00:00Z'))).toEqual({
      year: 2027,
      month: 0,
      dayOfWeek: 5,
      hour: 0,
      dateKey: '2027-01-01'
    });
  });

  it('follows daylight saving time', () => {
    expect(getAppDate(new Date('2026-07-10T22:30:00Z'))).toMatchObject({
      hour: 0,
      dateKey: '2026-07-11'
    });
  });
});

describe('getAppYearStart', () => {
  it('returns midnight in Budapest', () => {
    expect(getAppYearStart(2027).toISOString()).toBe('2026-12-31T23:00:00.000Z');
  });
});
