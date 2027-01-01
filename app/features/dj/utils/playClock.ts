import type { PlayClock } from '../types/dj.types';

export function getClockPosition(clock: PlayClock, now: number, isPlaying: boolean): number {
  if (!isPlaying) return clock.offset;
  const position = clock.offset + Math.max(0, now - clock.startedAt) * clock.rate;
  const { loop } = clock;
  if (!loop || position < loop.end) return position;
  return loop.start + ((position - loop.start) % (loop.end - loop.start));
}
