import type { AppDateParts } from '../types/appDate.types';

const APP_TIME_ZONE = 'Europe/Budapest';
const WINTER_OFFSET = '+01:00';

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23'
});

export function getAppDate(date: Date = new Date()): AppDateParts {
  const parts = new Map(formatter.formatToParts(date).map(({ type, value }) => [type, value]));
  const dateKey = `${parts.get('year')}-${parts.get('month')}-${parts.get('day')}`;
  return {
    year: Number(parts.get('year')),
    month: Number(parts.get('month')) - 1,
    dayOfWeek: new Date(`${dateKey}T00:00:00Z`).getUTCDay(),
    hour: Number(parts.get('hour')),
    dateKey
  };
}

export function getAppYearStart(year: number): Date {
  return new Date(`${year}-01-01T00:00:00${WINTER_OFFSET}`);
}
