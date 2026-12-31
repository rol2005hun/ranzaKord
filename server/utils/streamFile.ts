import type { ProbeRange, StreamFile } from '../types/stream.server.types';

const TAIL_PROBE_BYTES = 1000;

export function isSameStreamFile(a: StreamFile, b: StreamFile): boolean {
  if (a.itag !== b.itag) return false;
  return !a.contentLength || !b.contentLength || a.contentLength === b.contentLength;
}

export function preferStreamFile<T>(
  formats: T[],
  preferred: StreamFile | undefined,
  toStreamFile: (format: T) => StreamFile
): T[] {
  if (!preferred) return formats;
  const isPreferred = (format: T): boolean => isSameStreamFile(toStreamFile(format), preferred);
  return [...formats.filter(isPreferred), ...formats.filter((format) => !isPreferred(format))];
}

export function getProbeRanges(chunkSize: number, contentLength?: number): ProbeRange[] {
  if (!contentLength) return [{ start: 0, end: chunkSize - 1 }];
  const head = { start: 0, end: Math.min(chunkSize, contentLength) - 1 };
  if (contentLength <= chunkSize) return [head];
  return [head, { start: contentLength - TAIL_PROBE_BYTES, end: contentLength - 1 }];
}
