import type { UseWrappedFormat } from '../types/stats.types';

const SECONDS_IN_HOUR = 3600;
const SECONDS_IN_MINUTE = 60;

export function useWrappedFormat(): UseWrappedFormat {
  const { t, locale } = useI18n({ useScope: 'global' });

  function formatNumber(value: number): string {
    return value.toLocaleString(locale.value);
  }

  function formatListenTime(seconds: number): string {
    return seconds >= SECONDS_IN_HOUR
      ? t('stats.wrapped.listenedHours', {
          count: formatNumber(Math.floor(seconds / SECONDS_IN_HOUR))
        })
      : t('stats.wrapped.listenedMinutes', {
          count: formatNumber(Math.floor(seconds / SECONDS_IN_MINUTE))
        });
  }

  function formatDate(date: Date, options: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat(locale.value, options).format(date);
  }

  return { formatNumber, formatListenTime, formatDate };
}
