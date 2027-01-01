import type { Bar, BeatGrid, TrackStructure } from '../types/dj.types';

const LOW_FREQUENCY = 150;
const BAR_BEATS = 4;
const PHRASE_BEATS = 16;
const COMPARED_BEATS = 8;
const KICK_SHARE = 0.25;
const KICK_WEIGHT = 0.5;
const MAX_CHANGE = 2;
const SILENCE_SHARE = 0.001;
const SILENT_ENERGY = 0.05;
const TARGET_LEVEL = 0.2;
const MIN_GAIN = 0.5;
const MAX_GAIN = 1.6;
const LOUD_LEVEL = 0.3;

function getLowSamples(samples: Float32Array, sampleRate: number): Float32Array {
  const share = 1 - Math.exp((-2 * Math.PI * LOW_FREQUENCY) / sampleRate);
  const result = new Float32Array(samples.length);
  let first = 0;
  let second = 0;
  for (let index = 0; index < samples.length; index++) {
    first += share * (samples[index]! - first);
    second += share * (first - second);
    result[index] = second;
  }
  return result;
}

function getPower(samples: Float32Array, start: number, end: number): number {
  const from = Math.max(0, Math.round(start));
  const to = Math.min(samples.length, Math.round(end));
  let sum = 0;
  for (let index = from; index < to; index++) sum += samples[index]! ** 2;
  return to > from ? sum / (to - from) : 0;
}

function getMean(values: number[], start: number, end: number): number {
  const part = values.slice(Math.max(0, start), end);
  return part.length > 0 ? part.reduce((sum, value) => sum + value, 0) / part.length : 0;
}

function getChanges(powers: number[]): number[] {
  const silence = Math.max(...powers) * SILENCE_SHARE || 1;
  return powers.map((_, beat) => {
    if (beat === 0) return 0;
    const before = getMean(powers, beat - COMPARED_BEATS, beat) + silence;
    const after = getMean(powers, beat, beat + COMPARED_BEATS) + silence;
    return Math.max(-MAX_CHANGE, Math.min(MAX_CHANGE, Math.log(after / before) / 2));
  });
}

function sumEvery(values: number[], start: number, step: number): number {
  let sum = 0;
  for (let index = start; index < values.length; index += step) sum += values[index]!;
  return sum;
}

function pickBest(options: number[], getScore: (option: number) => number): number {
  return options.reduce((best, option) => (getScore(option) > getScore(best) ? option : best));
}

function getLevel(powers: number[]): number {
  const loudest = [...powers].sort((a, b) => b - a).slice(0, Math.ceil(powers.length / 2));
  return Math.sqrt(getMean(loudest, 0, loudest.length));
}

function getGain(level: number): number {
  return level > 0 ? Math.max(MIN_GAIN, Math.min(MAX_GAIN, TARGET_LEVEL / level)) : 1;
}

function getEnergy(level: number, kicks: number[]): number {
  if (level === 0) return 0;
  const pulse = getMean(kicks, 0, kicks.length) / level;
  return (Math.min(1, level / LOUD_LEVEL) + Math.min(1, pulse)) / 2;
}

export function findStructure(
  samples: Float32Array,
  sampleRate: number,
  { bpm, firstBeat }: BeatGrid
): TrackStructure {
  const beat = (60 / bpm) * sampleRate;
  const start = firstBeat * sampleRate;
  const count = Math.max(0, Math.floor((samples.length - start) / beat));
  if (count < BAR_BEATS) return { bars: [], phraseStart: firstBeat, gain: 1, energy: 0 };

  const lowSamples = getLowSamples(samples, sampleRate);
  const beats = Array.from({ length: count }, (_, index) => start + index * beat);
  const full = beats.map((from) => getPower(samples, from, from + beat));
  const low = beats.map((from) => getPower(lowSamples, from, from + beat));
  const kicks = beats.map((from) =>
    Math.sqrt(getPower(lowSamples, from, from + beat * KICK_SHARE))
  );
  const lowChanges = getChanges(low);
  const changes = getChanges(full).map((change, index) => (change + lowChanges[index]!) / 2);
  const novelty = changes.map((change) => change ** 2);
  const allNovelty = sumEvery(novelty, 0, 1) || 1;
  const allKicks = sumEvery(kicks, 0, 1) || 1;

  const downbeat = pickBest(
    [0, 1, 2, 3],
    (shift) =>
      sumEvery(novelty, shift, BAR_BEATS) / allNovelty +
      (KICK_WEIGHT * sumEvery(kicks, shift, BAR_BEATS)) / allKicks
  );
  const phrase = pickBest(
    [0, 1, 2, 3].map((bar) => downbeat + bar * BAR_BEATS),
    (shift) => sumEvery(novelty, shift, PHRASE_BEATS)
  );

  const levels = full.map((_, index) => Math.sqrt(getMean(full, index, index + COMPARED_BEATS)));
  const loudest = Math.max(...levels) || 1;
  const bars: Bar[] = [];
  for (let index = downbeat; index < count; index += BAR_BEATS) {
    const energyBefore = Math.sqrt(getMean(full, index - COMPARED_BEATS, index)) / loudest;
    bars.push({
      time: firstBeat + (index * 60) / bpm,
      energy: levels[index]! / loudest,
      energyBefore,
      change: energyBefore < SILENT_ENERGY ? 0 : changes[index]!,
      isPhrase: (index - phrase) % PHRASE_BEATS === 0
    });
  }
  const level = getLevel(full);
  return {
    bars,
    phraseStart: firstBeat + (phrase * 60) / bpm,
    gain: getGain(level),
    energy: getEnergy(level, kicks)
  };
}
