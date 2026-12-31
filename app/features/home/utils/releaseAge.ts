const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_IN_WEEK = 7;
const MAX_DAYS_SHOWN = 13;

export function formatReleaseAge(releasedAt: string, locale: string, now = Date.now()): string {
  const today = new Date(now).setHours(0, 0, 0, 0);
  const releaseDay = new Date(releasedAt).setHours(0, 0, 0, 0);
  const days = Math.max(0, Math.round((today - releaseDay) / DAY_MS));
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  return days <= MAX_DAYS_SHOWN
    ? format.format(-days, 'day')
    : format.format(-Math.round(days / DAYS_IN_WEEK), 'week');
}
