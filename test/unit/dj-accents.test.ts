import { describe, expect, it } from 'vitest';

import { getAccentState, planAccents } from '../../app/features/dj/utils/accents';

const bars = Array.from({ length: 120 }, (_, index) => ({
  time: index * 2,
  energy: 1,
  energyBefore: 1,
  change: { 20: 0.8, 22: 0.7, 60: -0.6 }[index] ?? 0,
  isPhrase: index % 8 === 0
}));
const request = { bars, bpm: 120, from: 0, until: 200 };

describe('planAccents', () => {
  it('picks a few varied moments that are far apart', () => {
    const accents = planAccents(request);
    expect(accents).toHaveLength(3);
    expect(accents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ style: 'accentBuild', time: 40 }),
        expect.objectContaining({ style: 'accentEcho', time: 120 })
      ])
    );
    const times = accents.map(({ time }) => time);
    expect(times[1]! - times[0]!).toBeGreaterThanOrEqual(25);
    expect(times[2]! - times[1]!).toBeGreaterThanOrEqual(25);
  });

  it('stays inside the allowed part of the song', () => {
    const times = planAccents({ ...request, from: 50, until: 110 }).map(({ time }) => time);
    expect(times.length).toBeGreaterThan(0);
    expect(times.every((time) => time >= 54 && time <= 110)).toBe(true);
  });

  it('leaves quiet songs alone', () => {
    const quiet = bars.map((bar) => ({ ...bar, energy: 0.2, energyBefore: 0.2 }));
    expect(planAccents({ ...request, bars: quiet })).toEqual([]);
  });
});

describe('getAccentState', () => {
  it('starts without a jump', () => {
    for (const style of ['accentBuild', 'accentSweep', 'accentEcho'] as const) {
      const { knobs, echo } = getAccentState({ style, time: 40, lead: 8, score: 1 }, -8);
      expect([...Object.values(knobs), echo].every((value) => Math.abs(value) < 0.001)).toBe(true);
    }
  });
});
