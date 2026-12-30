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
