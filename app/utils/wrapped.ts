import { getAppDate } from '#shared/utils/appDate';

export function isWrappedSeason(date: Date = new Date()): boolean {
  return getAppDate(date).month === 0;
}

export function getWrappedYear(date: Date = new Date()): number {
  const { year, month } = getAppDate(date);
  return month === 0 ? year - 1 : year;
}
