import { describe, expect, it } from 'vitest';

import { findBeatGrid } from '../../app/features/dj/utils/beatGrid';
import { findKey } from '../../app/features/dj/utils/musicalKey';
import { createOverview, createWaveform, findCues } from '../../app/features/dj/utils/waveform';

const RATE = 11025;

function createBeats(bpm: number, offset: number, seconds: number): Float32Array {
  const samples = new Float32Array(RATE * seconds);
  let seed = 1;
  const noise = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 1073741823.5 - 1;
  };
  for (let beat = 0; offset + (beat * 60) / bpm < seconds; beat++) {
    const start = Math.round((offset + (beat * 60) / bpm) * RATE);
    const hat = Math.round(start + (30 / bpm) * RATE);
    for (let index = 0; index < 2000 && start + index < samples.length; index++) {
      const time = index / RATE;
      samples[start + index]! += Math.sin(2 * Math.PI * 60 * time) * Math.exp(-time * 18);
      if (beat % 2) samples[start + index]! += noise() * 0.3 * Math.exp(-time * 30);
    }
    for (let index = 0; index < 400 && hat + index < samples.length; index++) {
      samples[hat + index]! += noise() * 0.15 * Math.exp((-index / RATE) * 90);
    }
  }
  return samples;
}

function createChords(chords: number[][], secondsPerChord = 2): Float32Array {
  const size = RATE * secondsPerChord;
  const samples = new Float32Array(size * chords.length);
  chords.forEach((notes, chord) => {
    for (const note of notes) {
      const frequency = 440 * 2 ** ((note - 69) / 12);
      for (let index = 0; index < size; index++) {
        samples[chord * size + index]! += Math.sin((2 * Math.PI * frequency * index) / RATE) * 0.2;
      }
    }
  });
  return samples;
}

describe('findBeatGrid', () => {
  it.each([
    [90, 0.2],
    [122, 0.11],
    [124.5, 0.3],
    [128, 0],
    [140, 0.25],
    [174, 0.1]
  ])('finds %s BPM and where the beat falls', (bpm, offset) => {
    const grid = findBeatGrid(createBeats(bpm, offset, 90), RATE);
    expect(grid).not.toBeNull();
    const ratio = Math.round(Math.log2(grid!.bpm / bpm));
    expect(grid!.bpm / 2 ** ratio).toBeCloseTo(bpm, 1);
    const beat = 60 / bpm;
    const gap = (((grid!.firstBeat - offset) % beat) + beat) % beat;
    expect(Math.min(gap, beat - gap)).toBeLessThan(0.025);
  });

  it('keeps common dance tempos at their real speed', () => {
    for (const bpm of [90, 110, 122, 128, 140]) {
      expect(findBeatGrid(createBeats(bpm, 0.1, 60), RATE)?.bpm).toBeCloseTo(bpm, 0);
    }
  });

  it('gives no grid for silence', () => {
    expect(findBeatGrid(new Float32Array(RATE * 5), RATE)).toBeNull();
  });
});

describe('findKey', () => {
  it('names C major', () => {
    const chords = [
      [48, 60, 64, 67],
      [53, 65, 69, 72],
      [55, 67, 71, 74],
      [48, 60, 64, 67]
    ];
    expect(findKey(createChords(chords), RATE)).toBe('8B');
  });

  it('names A minor', () => {
    const chords = [
      [45, 57, 60, 64],
      [50, 62, 65, 69],
      [52, 64, 68, 71],
      [45, 57, 60, 64]
    ];
    expect(findKey(createChords(chords), RATE)).toBe('8A');
  });

  it('has no key for silence', () => {
    expect(findKey(new Float32Array(RATE * 5), RATE)).toBe('');
  });
});

describe('waveform', () => {
  it('marks the loudest and the quietest phrase', () => {
    const samples = new Float32Array(RATE * 96);
    for (let index = 0; index < samples.length; index++) {
      const phrase = Math.floor(index / RATE / 8);
      const level = phrase === 4 ? 1 : phrase === 7 ? 0.1 : 0.5;
      samples[index] = Math.sin(index * 0.3) * level;
    }
    const waveform = createWaveform(samples, RATE);
    const cues = findCues(waveform, { bpm: 120, firstBeat: 0 }, 96);
    expect(cues).toEqual({ start: 0, peak: 32, calm: 56, end: 80 });
    expect(createOverview(waveform)).toHaveLength(100);
  });

  it('copes with a track shorter than a phrase', () => {
    const waveform = createWaveform(new Float32Array(RATE * 3).fill(0.5), RATE);
    const cues = findCues(waveform, { bpm: 120, firstBeat: 0.1 }, 3);
    expect(cues).toEqual({ start: 0.1, peak: 0.1, calm: 0.1, end: 0.1 });
  });
});
