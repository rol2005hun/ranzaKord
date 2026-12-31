import { useStreamStatsStore } from '../stores/useStreamStatsStore';

import type { UseStreamStats } from '../types/streamStats.types';

export function useStreamStats(): UseStreamStats {
  const store = useStreamStatsStore();
  const { $i18n } = useNuxtApp();

  function formatNumber(value: number): string {
    return new Intl.NumberFormat($i18n.locale.value).format(value);
  }

  function formatBytes(bytes?: number): string {
    return bytes && bytes > 0 ? formatFileSize(bytes, $i18n.locale.value) : '–';
  }

  function formatDuration(ms: number): string {
    return `${formatNumber(Math.round(ms))} ms`;
  }

  function formatDate(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '–';
    const time: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };
    return date.toDateString() === new Date().toDateString()
      ? date.toLocaleTimeString($i18n.locale.value, { ...time, second: '2-digit' })
      : date.toLocaleString($i18n.locale.value, { ...time, month: 'short', day: 'numeric' });
  }

  return { store, formatNumber, formatBytes, formatDuration, formatDate };
}
