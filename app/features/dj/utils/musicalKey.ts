import { createFft, createHann } from './fft';

const WINDOW = 8192;
const MIN_FREQUENCY = 65;
const MAX_FREQUENCY = 2000;
const MAX_FRAMES = 700;
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const MAJOR_CODES = [8, 3, 10, 5, 12, 7, 2, 9, 4, 11, 6, 1];
const MINOR_CODES = [5, 12, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10];

function getChroma(samples: Float32Array, sampleRate: number): number[] {
  const chroma = new Array<number>(12).fill(0);
  const transform = createFft(WINDOW);
  const hann = createHann(WINDOW);
  const real = new Float32Array(WINDOW);
  const imaginary = new Float32Array(WINDOW);
  const lastStart = samples.length - WINDOW;
  const hop = Math.max(WINDOW / 2, Math.ceil(lastStart / MAX_FRAMES));
  const firstBin = Math.ceil((MIN_FREQUENCY * WINDOW) / sampleRate);
  const lastBin = Math.floor((MAX_FREQUENCY * WINDOW) / sampleRate);

  for (let start = 0; start <= lastStart; start += hop) {
    for (let index = 0; index < WINDOW; index++) {
      real[index] = samples[start + index]! * hann[index]!;
      imaginary[index] = 0;
    }
    transform(real, imaginary);
    const levels = new Float32Array(lastBin + 2);
    for (let bin = firstBin - 1; bin <= lastBin + 1; bin++) {
      levels[bin] = Math.hypot(real[bin]!, imaginary[bin]!);
    }
    for (let bin = firstBin; bin <= lastBin; bin++) {
      const level = levels[bin]!;
      if (level < levels[bin - 1]! || level < levels[bin + 1]!) continue;
      const pitch = 69 + 12 * Math.log2((bin * sampleRate) / WINDOW / 440);
      const note = ((Math.round(pitch) % 12) + 12) % 12;
      chroma[note] = chroma[note]! + Math.sqrt(level);
    }
  }
  return chroma;
}

function correlate(chroma: number[], profile: number[], root: number): number {
  const chromaMean = chroma.reduce((sum, value) => sum + value, 0) / 12;
  const profileMean = profile.reduce((sum, value) => sum + value, 0) / 12;
  let product = 0;
  let chromaPower = 0;
  let profilePower = 0;
  for (let step = 0; step < 12; step++) {
    const x = chroma[(root + step) % 12]! - chromaMean;
    const y = profile[step]! - profileMean;
    product += x * y;
    chromaPower += x * x;
    profilePower += y * y;
  }
  return chromaPower > 0 ? product / Math.sqrt(chromaPower * profilePower) : 0;
}

export function findKey(samples: Float32Array, sampleRate: number): string {
  const chroma = getChroma(samples, sampleRate);
  let best = '';
  let bestScore = 0;
  for (let root = 0; root < 12; root++) {
    const major = correlate(chroma, MAJOR, root);
    const minor = correlate(chroma, MINOR, root);
    if (major > bestScore) {
      bestScore = major;
      best = `${MAJOR_CODES[root]}B`;
    }
    if (minor > bestScore) {
      bestScore = minor;
      best = `${MINOR_CODES[root]}A`;
    }
  }
  return best;
}
