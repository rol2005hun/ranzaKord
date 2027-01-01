import { createFft, createHann } from './fft';

import type { BeatGrid, Onsets } from '../types/dj.types';

const WINDOW = 512;
const HOP = 128;
const MIN_BPM = 70;
const MAX_BPM = 180;
const PREFERRED_BPM = 122;
const TEMPO_SPREAD = 0.9;
const FOLD_BINS = 48;
const SNAP_BPM = 0.04;
const LOW_FREQUENCY = 170;
const ONSET_LAG_SECONDS = 0.5;

function getOnsets(samples: Float32Array, sampleRate: number): Onsets {
  const frames = Math.max(0, Math.floor((samples.length - WINDOW) / HOP));
  const all = new Float32Array(frames);
  const low = new Float32Array(frames);
  const lowBins = Math.round((LOW_FREQUENCY * WINDOW) / sampleRate);
  const transform = createFft(WINDOW);
  const hann = createHann(WINDOW);
  const real = new Float32Array(WINDOW);
  const imaginary = new Float32Array(WINDOW);
  const previous = new Float32Array(WINDOW / 2);

  for (let frame = 0; frame < frames; frame++) {
    for (let index = 0; index < WINDOW; index++) {
      real[index] = samples[frame * HOP + index]! * hann[index]!;
      imaginary[index] = 0;
    }
    transform(real, imaginary);
    let flux = 0;
    let lowFlux = 0;
    for (let bin = 1; bin < WINDOW / 2; bin++) {
      const level = Math.log1p(20 * Math.hypot(real[bin]!, imaginary[bin]!));
      const rise = level - previous[bin]!;
      previous[bin] = level;
      if (rise <= 0 || frame === 0) continue;
      flux += rise;
      if (bin < lowBins) lowFlux += rise;
    }
    all[frame] = flux + lowFlux * 2;
    low[frame] = lowFlux;
  }
  return { all, low };
}

function flatten(onsets: Float32Array, radius: number): Float32Array {
  const result = new Float32Array(onsets.length);
  let sum = 0;
  for (let index = 0; index < Math.min(radius, onsets.length); index++) sum += onsets[index]!;
  for (let index = 0; index < onsets.length; index++) {
    if (index + radius < onsets.length) sum += onsets[index + radius]!;
    if (index - radius - 1 >= 0) sum -= onsets[index - radius - 1]!;
    const count = Math.min(onsets.length - 1, index + radius) - Math.max(0, index - radius) + 1;
    result[index] = Math.max(0, onsets[index]! - sum / count);
  }
  return result;
}

function getRoughBpm(onsets: Float32Array, frameRate: number): number {
  const correlate = (lag: number): number => {
    const low = Math.floor(lag);
    const share = lag - low;
    let sum = 0;
    for (let index = 0; index + low + 1 < onsets.length; index++) {
      const later = onsets[index + low]! * (1 - share) + onsets[index + low + 1]! * share;
      sum += onsets[index]! * later;
    }
    return sum / Math.max(1, onsets.length - low);
  };

  let best = PREFERRED_BPM;
  let bestScore = -1;
  for (let bpm = MIN_BPM; bpm <= MAX_BPM; bpm += 0.5) {
    const lag = (60 / bpm) * frameRate;
    const distance = Math.log2(bpm / PREFERRED_BPM) / TEMPO_SPREAD;
    const strength = correlate(lag) + 0.5 * correlate(lag * 2) + 0.5 * correlate(lag * 4);
    const score = strength * Math.exp(-0.5 * distance * distance);
    if (score > bestScore) {
      bestScore = score;
      best = bpm;
    }
  }
  return best;
}

function fold(onsets: Float32Array, period: number): { score: number; phase: number } {
  const bins = new Float32Array(FOLD_BINS);
  for (let index = 0; index < onsets.length; index++) {
    const value = onsets[index]!;
    if (value === 0) continue;
    const place = ((index / period) % 1) * FOLD_BINS;
    const low = Math.floor(place);
    const share = place - low;
    bins[low] = bins[low]! + value * (1 - share);
    const next = (low + 1) % FOLD_BINS;
    bins[next] = bins[next]! + value * share;
  }
  let score = -1;
  let phase = 0;
  for (let bin = 0; bin < FOLD_BINS; bin++) {
    const before = bins[(bin + FOLD_BINS - 1) % FOLD_BINS]!;
    const after = bins[(bin + 1) % FOLD_BINS]!;
    const total = before + bins[bin]! + after;
    if (total <= score) continue;
    score = total;
    phase = (bin + (total > 0 ? (after - before) / total : 0)) / FOLD_BINS;
  }
  return { score, phase };
}

function refineBpm(onsets: Float32Array, frameRate: number, rough: number): number {
  let best = rough;
  for (const { range, step } of [
    { range: 1, step: 0.05 },
    { range: 0.06, step: 0.005 }
  ]) {
    const center = best;
    let bestScore = -1;
    for (let bpm = center - range; bpm <= center + range; bpm += step) {
      const { score } = fold(onsets, (60 / bpm) * frameRate);
      if (score > bestScore) {
        bestScore = score;
        best = bpm;
      }
    }
  }
  const whole = Math.round(best);
  return Math.abs(best - whole) <= SNAP_BPM ? whole : Math.round(best * 100) / 100;
}

export function findBeatGrid(samples: Float32Array, sampleRate: number): BeatGrid | null {
  const frameRate = sampleRate / HOP;
  const raw = getOnsets(samples, sampleRate);
  const radius = Math.round(frameRate * ONSET_LAG_SECONDS);
  const onsets = flatten(raw.all, radius);
  if (!onsets.some((value) => value > 0)) return null;

  const bpm = refineBpm(onsets, frameRate, getRoughBpm(onsets, frameRate));
  const beat = 60 / bpm;
  const lowOnsets = flatten(raw.low, radius);
  const hasLow = lowOnsets.some((value) => value > 0);
  const { phase } = fold(hasLow ? lowOnsets : onsets, beat * frameRate);
  const delay = (WINDOW * 0.75) / sampleRate;
  const firstBeat = (((phase * beat + delay) % beat) + beat) % beat;
  return { bpm, firstBeat };
}
