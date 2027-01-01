import type { BeatGrid, CrateItem, MatchLevel, TrackFeatures } from '../types/dj.types';

export const MAX_TEMPO = 8;

const MATCH_ORDER: MatchLevel[] = ['perfect', 'tempo', 'key', 'unknown', 'none'];

export function getBeatFactor(ownBpm: number, targetBpm: number): number {
  return [1, 0.5, 2].reduce((best, factor) =>
    Math.abs((targetBpm * factor) / ownBpm - 1) < Math.abs((targetBpm * best) / ownBpm - 1)
      ? factor
      : best
  );
}

export function getSyncTempo(ownBpm: number, targetBpm: number): number | null {
  const tempo = ((targetBpm * getBeatFactor(ownBpm, targetBpm)) / ownBpm - 1) * 100;
  return Math.abs(tempo) <= MAX_TEMPO ? tempo : null;
}

export function areKeysClose(first: string, second: string): boolean {
  const firstNumber = Number.parseInt(first, 10);
  const secondNumber = Number.parseInt(second, 10);
  if (!firstNumber || !secondNumber) return false;
  const gap = Math.abs(firstNumber - secondNumber);
  const distance = Math.min(gap, 12 - gap);
  return distance === 0 || (distance === 1 && first.at(-1) === second.at(-1));
}

export function shiftKey(key: string, tempo: number): string {
  const number = Number.parseInt(key, 10);
  if (!number) return key;
  const semitones = Math.round(12 * Math.log2(1 + tempo / 100));
  return `${((((number - 1 + semitones * 7) % 12) + 12) % 12) + 1}${key.at(-1)}`;
}

export function getMatch(
  candidate: TrackFeatures | null,
  live: TrackFeatures | null,
  liveTempo = 0
): MatchLevel {
  if (!candidate || !live) return 'unknown';
  const hasTempo = getSyncTempo(candidate.bpm, live.bpm * (1 + liveTempo / 100)) !== null;
  const hasKey = areKeysClose(candidate.key, live.key);
  if (hasTempo && hasKey) return 'perfect';
  if (hasKey) return 'key';
  return hasTempo ? 'tempo' : 'none';
}

export function sortByMatch(items: CrateItem[]): CrateItem[] {
  return [...items].sort(
    (first, second) => MATCH_ORDER.indexOf(first.match) - MATCH_ORDER.indexOf(second.match)
  );
}

export function getBeat(position: number, { bpm, firstBeat }: BeatGrid): number {
  return ((position - firstBeat) * bpm) / 60;
}

export function alignToBeat(
  position: number,
  own: BeatGrid,
  otherPosition: number,
  other: BeatGrid
): number {
  const factor = getBeatFactor(own.bpm, other.bpm);
  const share = getBeat(otherPosition, { ...other, bpm: other.bpm * factor });
  const phase = share - Math.floor(share);
  const beat = Math.round(getBeat(position, own) - phase) + phase;
  const aligned = own.firstBeat + (beat * 60) / own.bpm;
  return aligned < 0 ? aligned + 60 / own.bpm : aligned;
}
