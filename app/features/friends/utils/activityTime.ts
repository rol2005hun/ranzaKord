const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export function formatActivityTime(updatedAt: number, locale: string, now = Date.now()): string {
  const elapsed = Math.max(0, now - updatedAt);
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (elapsed < HOUR_MS)
    return format.format(-Math.max(1, Math.round(elapsed / MINUTE_MS)), 'minute');
  if (elapsed < DAY_MS) return format.format(-Math.round(elapsed / HOUR_MS), 'hour');
  return format.format(-Math.round(elapsed / DAY_MS), 'day');
}
