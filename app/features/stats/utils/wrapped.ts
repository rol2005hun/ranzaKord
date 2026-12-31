import type { ListeningRhythm, WrappedBar } from '../types/stats.types';

const HOURS_IN_DAY = 24;
const PERCENT = 100;

export function buildBars(
  values: number[],
  highlighted: number[],
  labels: string[] = []
): WrappedBar[] {
  const max = Math.max(...values, 0);
  return values.map((value, index) => ({
    key: index,
    heightPercent: max > 0 ? Math.round((value / max) * PERCENT) : 0,
    isHighlighted: highlighted.includes(index),
    label: labels[index]
  }));
}

export function getPeakIndex(values: number[]): number | null {
  const max = Math.max(...values, 0);
  return max > 0 ? values.indexOf(max) : null;
}

export function getPeakHours(peakHour: number): number[] {
  return [-1, 0, 1].map((offset) => (peakHour + offset + HOURS_IN_DAY) % HOURS_IN_DAY);
}

export function getPeakShare(rhythm: ListeningRhythm): number {
  const hours = rhythm.hourlyListenSeconds ?? [];
  const total = hours.reduce((sum, seconds) => sum + seconds, 0);
  if (rhythm.peakHour === null || total === 0) return 0;
  const peak = getPeakHours(rhythm.peakHour).reduce((sum, hour) => sum + (hours[hour] ?? 0), 0);
  return Math.round((peak / total) * PERCENT);
}

export function getDifferenceFromAverage(userSeconds: number, averageSeconds: number): number {
  return averageSeconds > 0
    ? Math.round(((userSeconds - averageSeconds) / averageSeconds) * PERCENT)
    : 0;
}

export function getWrappedDate(dateKey: string): Date | null {
  const [year, month, day] = dateKey.split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

export function getArtistPath(name: string): string {
  return `/artist/${encodeURIComponent(name)}`;
}
