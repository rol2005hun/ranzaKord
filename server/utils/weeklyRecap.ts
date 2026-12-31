import { getPrimaryArtist } from './newReleases';

import type { WeekListen, WeekRange } from '../types/weeklyRecap.types';
import type { WeeklyArtist } from '../../app/features/home/types/home.types';

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_IN_WEEK = 7;
const MIN_DISCOVERY_PLAYS = 2;

function shiftDateKey(dateKey: string, days: number): string {
  return new Date(Date.parse(`${dateKey}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function getLastWeek(todayKey: string, dayOfWeek: number): WeekRange {
  const daysSinceMonday = (dayOfWeek + DAYS_IN_WEEK - 1) % DAYS_IN_WEEK;
  const monday = shiftDateKey(todayKey, -daysSinceMonday);
  return { from: shiftDateKey(monday, -DAYS_IN_WEEK), to: shiftDateKey(monday, -1) };
}

export function getPreviousWeek({ from }: WeekRange): WeekRange {
  return { from: shiftDateKey(from, -DAYS_IN_WEEK), to: shiftDateKey(from, -1) };
}

export function sumSeconds(listens: Array<{ seconds: number }>): number {
  return listens.reduce((total, { seconds }) => total + seconds, 0);
}

export function rankArtists(listens: WeekListen[]): WeeklyArtist[] {
  const artists = new Map<string, WeeklyArtist & { seconds: number }>();
  for (const { artist, plays, seconds } of listens) {
    const name = getPrimaryArtist(artist);
    const key = name.toLowerCase();
    if (!key || key === 'unknown') continue;
    const known = artists.get(key) ?? { name, plays: 0, seconds: 0 };
    artists.set(key, {
      name: known.name,
      plays: known.plays + plays,
      seconds: known.seconds + seconds
    });
  }
  return [...artists.values()]
    .filter(({ plays }) => plays > 0)
    .sort((a, b) => b.plays - a.plays || b.seconds - a.seconds)
    .map(({ name, plays }) => ({ name, plays }));
}

export function pickDiscovery(
  artists: WeeklyArtist[],
  knownArtists: string[]
): WeeklyArtist | null {
  if (knownArtists.length === 0) return null;
  const known = new Set(knownArtists.map((artist) => getPrimaryArtist(artist).toLowerCase()));
  return (
    artists.find(
      ({ name, plays }) => plays >= MIN_DISCOVERY_PLAYS && !known.has(name.toLowerCase())
    ) ?? null
  );
}

export function pickTopTrack(listens: WeekListen[]): WeekListen | null {
  const [top] = [...listens].sort((a, b) => b.plays - a.plays || b.seconds - a.seconds);
  return top && top.plays > 0 ? top : null;
}
