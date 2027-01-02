import { describe, expect, it } from 'vitest';

import { PITCH_DELAY, PitchShifter } from '../../app/features/dj/utils/pitchShifter';

const RATE = 44_100;
const BLOCK = 128;

function shift(input: Float32Array, ratio: number): Float32Array {
  const shifter = new PitchShifter();
  const result = new Float32Array(input.length);
  for (let start = 0; start + BLOCK <= input.length; start += BLOCK) {
    const block = input.subarray(start, start + BLOCK);
    shifter.process([block, block], [result.subarray(start, start + BLOCK)], ratio);
  }
  return result;
}

function createSine(frequency: number, seconds = 3): Float32Array {
  return Float32Array.from({ length: Math.floor((seconds * RATE) / BLOCK) * BLOCK }, (_, index) =>
    Math.sin((2 * Math.PI * frequency * (index + 1)) / RATE)
  );
}

function getFrequency(samples: Float32Array): number {
  let first = 0;
  let last = 0;
  let periods = -1;
  for (let index = RATE / 2; index < samples.length; index++) {
    if (samples[index - 1]! >= 0 || samples[index]! < 0) continue;
    if (periods < 0) first = index;
    last = index;
    periods++;
  }
  return (periods * RATE) / (last - first);
}

describe('PitchShifter', () => {
  it('only delays the sound when the speed is unchanged', () => {
    const input = createSine(300, 0.5);
    const output = shift(input, 1);
    expect(output[PITCH_DELAY + 5000]).toBe(input[5000]);
    expect(output[input.length - 1]).toBe(input[input.length - 1 - PITCH_DELAY]);
  });

  it.each([0.92, 0.97, 1.03, 1.08])('restores the pitch of a song played at %f', (speed) => {
    for (const note of [55, 440, 2000]) {
      const output = shift(createSine(note * speed), 1 / speed);
      expect(Math.abs(getFrequency(output) / note - 1)).toBeLessThan(0.004);
      const steepest = (2 * Math.PI * note) / RATE;
      for (let index = RATE / 2; index < output.length; index++) {
        expect(Math.abs(output[index]! - output[index - 1]!) < steepest * 1.3).toBe(true);
      }
    }
  });

  it.each([0.92, 1.08])('keeps the beats in place at %f', (speed) => {
    const beat = RATE / 2;
    const input = new Float32Array(beat * 10);
    for (let hit = 0; hit < 10; hit++) {
      for (let step = 0; step < 3000; step++) {
        input[hit * beat + step] = Math.exp(-step / 600) * Math.sin(step / 12);
      }
    }
    const output = shift(input, 1 / speed);
    for (let hit = 1; hit < 9; hit++) {
      const from = hit * beat - 2000;
      const start = output.subarray(from, from + beat).findIndex((value) => Math.abs(value) > 0.3);
      const late = from + start - hit * beat - PITCH_DELAY;
      expect(Math.abs(late) / RATE).toBeLessThan(0.016);
    }
  });
});
