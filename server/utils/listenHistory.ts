import type { ListenTotals, YearTrackStat } from '../types/listenHistory.types';

const DAY_MS = 24 * 60 * 60 * 1000;

export function getTrackedSince(
  eventDateKeys: string[],
  firstPlayDates: (Date | undefined)[]
): string | null {
  const firstEventKey = eventDateKeys.reduce<string | null>(
    (earliest, key) => (earliest === null || key < earliest ? key : earliest),
    null
  );
  if (firstEventKey === null) return null;

  const firstEventDay = Date.parse(`${firstEventKey}T00:00:00Z`);
  const hasEarlierPlays = firstPlayDates.some(
    (date) => date !== undefined && new Date(date).getTime() < firstEventDay - DAY_MS
  );
  return hasEarlierPlays ? firstEventKey : null;
}

export function excludeLaterListening(
  stats: YearTrackStat[],
  laterTotals: ListenTotals[]
): YearTrackStat[] {
  const laterByTrack = new Map(
    laterTotals.map((totals) => [`${totals.userId}__${totals.trackId}`, totals])
  );

  return stats.flatMap((stat) => {
    const later = laterByTrack.get(`${stat.userId}__${stat.trackId}`);
    if (!later) return [stat];

    const playCount = Math.max(0, stat.playCount - later.playCount);
    const totalListening = Math.max(0, stat.totalListening - later.totalListening);
    const skipCount = Math.max(0, stat.skipCount - later.skipCount);
    return playCount + totalListening + skipCount > 0
      ? [{ ...stat, playCount, totalListening, skipCount }]
      : [];
  });
}
