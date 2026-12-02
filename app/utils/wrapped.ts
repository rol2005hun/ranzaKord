export function isWrappedSeason(date: Date = new Date()): boolean {
  return date.getMonth() === 0;
}

export function getWrappedYear(date: Date = new Date()): number {
  return date.getFullYear() - 1;
}
