const UNITS = ['KB', 'MB', 'GB', 'TB'];

export function formatFileSize(bytes: number, locale: string): string {
  let value = Math.max(0, bytes) / 1024;
  let unit = 0;
  while (value >= 1000 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  const formatted = new Intl.NumberFormat(locale, {
    maximumFractionDigits: value < 10 ? 1 : 0
  }).format(value);
  return `${formatted} ${UNITS[unit]}`;
}
