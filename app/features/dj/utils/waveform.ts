import type { BeatGrid, CuePoints, Waveform } from '../types/dj.types';

const PEAKS_PER_SECOND = 100;
const OVERVIEW_BARS = 100;
const PHRASE_BEATS = 16;
const END_BEATS = 32;

export function createWaveform(samples: Float32Array, sampleRate: number): Waveform {
  const size = Math.floor(sampleRate / PEAKS_PER_SECOND);
  const length = Math.ceil(samples.length / size);
  const fullLevels = new Float32Array(length);
  const highLevels = new Float32Array(length);
  let fullMax = 0;
  let highMax = 0;
  for (let peak = 0; peak < length; peak++) {
    const start = peak * size;
    const end = Math.min(samples.length, start + size);
    let power = 0;
    let highPower = 0;
    for (let index = start; index < end; index++) {
      const sample = samples[index]!;
      const change = sample - (samples[index - 1] ?? 0);
      power += sample * sample;
      highPower += change * change;
    }
    const full = Math.sqrt(power / (end - start));
    const high = Math.sqrt(highPower / (end - start));
    fullLevels[peak] = full;
    highLevels[peak] = high;
    fullMax = Math.max(fullMax, full);
    highMax = Math.max(highMax, high);
  }
  const scale = (levels: Float32Array, max: number): Uint8Array =>
    Uint8Array.from(levels, (level) => (max > 0 ? Math.round((level / max) * 255) : 0));
  return {
    rate: sampleRate / size,
    full: scale(fullLevels, fullMax),
    high: scale(highLevels, highMax)
  };
}

function getMean(levels: Uint8Array, start: number, end: number): number {
  const from = Math.max(0, Math.floor(start));
  const to = Math.min(levels.length, Math.max(from + 1, Math.floor(end)));
  let sum = 0;
  for (let index = from; index < to; index++) sum += levels[index]!;
  return to > from ? sum / (to - from) : 0;
}

export function createOverview({ full }: Waveform): number[] {
  const means = Array.from({ length: OVERVIEW_BARS }, (_, bar) =>
    getMean(full, (bar * full.length) / OVERVIEW_BARS, ((bar + 1) * full.length) / OVERVIEW_BARS)
  );
  const max = Math.max(...means);
  return means.map((mean) => (max > 0 ? Math.max(0.06, mean / max) : 0.06));
}

export function findCues(
  { full, rate }: Waveform,
  { bpm, firstBeat }: BeatGrid,
  duration: number
): CuePoints {
  const beat = 60 / bpm;
  const phrase = beat * PHRASE_BEATS;
  const count = Math.floor((duration - firstBeat) / phrase);
  const energies = Array.from({ length: Math.max(0, count) }, (_, index) => {
    const start = firstBeat + index * phrase;
    return getMean(full, start * rate, (start + phrase) * rate);
  });
  const end = firstBeat + Math.max(0, count - END_BEATS / PHRASE_BEATS) * phrase;
  const last = Math.max(1, energies.length - END_BEATS / PHRASE_BEATS);
  let peak = 0;
  for (let index = 1; index < last; index++) {
    if ((energies[index] ?? 0) > (energies[peak] ?? 0) * 1.03) peak = index;
  }
  let calm = Math.min(1, last - 1);
  for (let index = 2; index < last; index++) {
    if ((energies[index] ?? 0) < (energies[calm] ?? 0)) calm = index;
  }
  return {
    start: firstBeat,
    peak: firstBeat + peak * phrase,
    calm: firstBeat + calm * phrase,
    end
  };
}
