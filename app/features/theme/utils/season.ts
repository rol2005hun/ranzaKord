import { DATED_SEASONS, YEARLY_SEASONS } from '../constants/appearance';

import type { ActiveDecor, DecorMode, MonthDay } from '../types/theme.types';

function toOrdinal({ month, day }: MonthDay): number {
  return month * 100 + day;
}

function toIsoDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function getSeasonalDecor(date: Date): ActiveDecor {
  const isoDay = toIsoDay(date);
  const dated = DATED_SEASONS.find(({ from, to }) => isoDay >= from && isoDay <= to);
  if (dated) return dated.decor;

  const today = toOrdinal({ month: date.getMonth() + 1, day: date.getDate() });
  const yearly = YEARLY_SEASONS.find((season) => {
    const from = toOrdinal(season.from);
    const to = toOrdinal(season.to);
    return from <= to ? today >= from && today <= to : today >= from || today <= to;
  });
  return yearly?.decor ?? 'none';
}

export function resolveDecor(mode: DecorMode, date: Date): ActiveDecor {
  return mode === 'auto' ? getSeasonalDecor(date) : mode;
}
