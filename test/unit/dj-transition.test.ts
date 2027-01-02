import { describe, expect, it } from 'vitest';

import { shiftKey } from '../../app/features/dj/utils/matching';
import { findStructure } from '../../app/features/dj/utils/trackStructure';
import { getMixState, planTransition } from '../../app/features/dj/utils/transition';

import type {
  Bar,
  MixTrack,
  TransitionPlan,
  TransitionRequest,
  TransitionStyle
} from '../../app/features/dj/types/dj.types';

const RATE = 11025;
const STYLES: TransitionStyle[] = ['blend', 'loop', 'filter', 'drop', 'fade', 'echo', 'brake'];

function createSong(bpm: number, offset: number, levels: number[], pickup = 0): Float32Array {
  const beat = (60 / bpm) * RATE;
  const samples = new Float32Array(Math.ceil((levels.length * 16 + pickup + 1) * beat));
  for (let index = 0; index < levels.length * 16; index++) {
    const start = Math.round(offset * RATE + (index + pickup) * beat);
    const level = levels[Math.floor(index / 16)]!;
    for (let step = 0; step < beat && start + step < samples.length; step++) {
      const time = step / RATE;
      samples[start + step]! +=
        level *
        (0.6 * Math.sin(2 * Math.PI * 55 * time) * Math.exp(-time * 12) +
          0.2 * Math.sin(2 * Math.PI * 440 * time));
    }
  }
  return samples;
}

function createTrack(changes: Partial<MixTrack> = {}, drop = 8, fall = 56): MixTrack {
  const bpm = changes.bpm ?? 120;
  const bar = 240 / bpm;
  const bars: Bar[] = Array.from({ length: 64 }, (_, index) => ({
    time: index * bar,
    energy: index >= drop && index < fall ? 1 : 0.4,
    energyBefore: index > drop && index <= fall ? 1 : 0.4,
    change: index === drop ? 0.9 : index === fall ? -0.9 : 0,
    isPhrase: index % 4 === 0
  }));
  return { bpm, key: '8A', tempo: 0, duration: 64 * bar, bars, ...changes };
}

function plan(changes: Partial<TransitionRequest> = {}): TransitionPlan {
  return planTransition({
    live: createTrack(),
    next: createTrack(),
    from: 10,
    isNow: false,
    isKeyLocked: false,
    recentStyles: [],
    ...changes
  });
}

describe('findStructure', () => {
  it.each([0, 1, 2, 3])('finds the first beat of the bars after %i extra beats', (pickup) => {
    const samples = createSong(120, 0, [0.3, 0.3, 1, 1, 0.3, 1], pickup);
    const { bars, phraseStart } = findStructure(samples, RATE, { bpm: 120, firstBeat: 0 });
    const drop = bars.reduce((best, bar) => (bar.change > best.change ? bar : best));
    expect((phraseStart - pickup * 0.5) % 8).toBeCloseTo(0);
    expect([16, 40].map((time) => time + pickup * 0.5)).toContain(drop.time);
    expect(drop.isPhrase).toBe(true);
  });

  it('turns loud tracks down and quiet ones up', () => {
    const getGain = (level: number): number =>
      findStructure(createSong(120, 0, [level, level]), RATE, { bpm: 120, firstBeat: 0 }).gain;
    expect(getGain(1.6)).toBeLessThan(1);
    expect(getGain(0.3)).toBeGreaterThan(1);
  });

  it('copes with silence and very short tracks', () => {
    const grid = { bpm: 120, firstBeat: 0 };
    expect(findStructure(new Float32Array(100), RATE, grid).bars).toEqual([]);
    const { bars, gain } = findStructure(new Float32Array(RATE * 20), RATE, grid);
    expect(gain).toBe(1);
    expect(bars.every(({ energy, change }) => energy === 0 && change === 0)).toBe(true);
  });
});

describe('planTransition', () => {
  it('lands the drop of the next track where the live one calms down', () => {
    expect(plan()).toMatchObject({ exit: 112, entry: 16, isSynced: true });
  });

  it('swaps styles instead of repeating the same one', () => {
    const first = plan();
    expect(plan({ recentStyles: [first.style] }).style).not.toBe(first.style);
  });

  it('goes through several styles before one returns', () => {
    const styles: TransitionStyle[] = [];
    for (let index = 0; index < 3; index++) {
      styles.unshift(plan({ recentStyles: styles.slice(0, 2) }).style);
    }
    expect(new Set(styles)).toEqual(new Set(['drop', 'blend', 'loop']));
  });

  it('loops the last loud bars when the live track is about to end', () => {
    const live = createTrack({}, 8, 63);
    expect(plan({ live, from: 121, recentStyles: ['drop'] })).toMatchObject({
      style: 'loop',
      lead: 8,
      exit: 126
    });
  });

  it('does not loop a quiet ending', () => {
    const live = createTrack();
    live.bars = live.bars.map((bar) => ({ ...bar, energyBefore: 0.2 }));
    expect(plan({ live, from: 100, recentStyles: ['drop', 'blend'] }).style).not.toBe('loop');
  });

  it('does not overlay tracks with far tempos', () => {
    const next = createTrack({ bpm: 98 });
    const first = plan({ next });
    expect(first).toMatchObject({ isSynced: false, nextTempo: 0 });
    expect(first.style).toBe('fade');
    expect(plan({ next, recentStyles: [first.style] }).style).not.toBe(first.style);
  });

  it('hits a loud bar of the next track after a brake, not its quiet intro', () => {
    const next = createTrack({ bpm: 98 }, 8);
    const { style, entry } = plan({ next, recentStyles: ['echo', 'fade'] });
    expect(style).toBe('brake');
    expect(entry).toBeCloseTo((8 * 240) / 98);
  });

  it('never cuts long parts off a song, whatever style it picks', () => {
    const long = { duration: 256, bars: [] as Bar[] };
    long.bars = Array.from({ length: 128 }, (_, index) => ({
      time: index * 2,
      energy: index >= 50 && index < 76 ? 1 : 0.6,
      energyBefore: index > 50 && index <= 76 ? 1 : 0.6,
      change: index === 50 ? 0.9 : index === 76 ? -0.9 : 0,
      isPhrase: index % 4 === 0
    }));
    for (const bpm of [120, 98]) {
      for (const first of STYLES) {
        for (const second of STYLES) {
          const { style, lead, exit, entry } = plan({
            live: createTrack(long),
            next: createTrack({ ...long, bpm }),
            recentStyles: [first, second]
          });
          const heardFrom = ['drop', 'echo', 'brake'].includes(style) ? entry : entry - lead * 0.5;
          expect(256 - exit).toBeLessThanOrEqual(26);
          expect(heardFrom).toBeLessThanOrEqual(24);
        }
      }
    }
  });

  it('starts and ends on a phrase when nothing bigger happens', () => {
    const steady = createTrack();
    steady.bars = steady.bars.map((bar, index) => ({
      ...bar,
      energy: 0.8 + (index % 3) / 20,
      energyBefore: 0.8 + (index % 5) / 20,
      change: 0
    }));
    for (const style of STYLES) {
      const { exit, entry } = plan({ live: steady, next: steady, recentStyles: [style] });
      expect([exit % 8, entry % 8]).toEqual([0, 0]);
    }
  });

  it('leaves before a silent ending', () => {
    const live = createTrack();
    live.bars = live.bars.map((bar, index) =>
      index > 40 ? { ...bar, energy: 0, energyBefore: 0, change: 0 } : bar
    );
    const { exit } = plan({ live });
    expect(exit).toBeLessThanOrEqual(80);
    expect(exit).toBeGreaterThanOrEqual(56);
  });

  it('avoids long blends when the keys clash', () => {
    expect(plan({ next: createTrack({ key: '2B' }) }).style).not.toBe('blend');
  });

  it('mixes at the next phrase when asked to hurry', () => {
    const { exit, lead } = plan({ isNow: true, from: 33 });
    expect(exit % 8).toBe(0);
    expect(exit - lead * 0.5).toBeGreaterThanOrEqual(33);
    expect(exit).toBeLessThanOrEqual(33 + 16);
  });

  it('still has a way out at the very end or without any bars', () => {
    expect(plan({ from: 127.9 })).toMatchObject({ style: 'echo', lead: 0, exit: 127.9 });
    expect(plan({ next: createTrack({ bars: [] }) })).toMatchObject({ lead: 0, entry: 0 });
  });
});

describe('getMixState', () => {
  const create = (style: TransitionStyle): TransitionPlan => ({
    ...plan(),
    style,
    lead: 16,
    tail: 8
  });

  it.each(STYLES)('%s starts on the old track and ends cleanly on the new one', (style) => {
    expect(getMixState(create(style), -16).crossfade).toBe(0);
    expect(getMixState(create(style), 8)).toMatchObject({
      crossfade: 1,
      incoming: { high: 0, mid: 0, low: 0, filter: 0 },
      echo: 0,
      riser: 0,
      roll: 0
    });
  });

  it.each(['blend', 'loop', 'filter', 'drop', 'fade'] as const)(
    '%s never plays two basslines',
    (style) => {
      for (let beat = -16; beat <= 8; beat += 0.25) {
        const { crossfade, incoming, outgoing } = getMixState(create(style), beat);
        const isOldHeard = crossfade < 1 && outgoing.low > -0.5;
        const isNewHeard = crossfade > 0 && incoming.low > -0.5;
        expect(isOldHeard && isNewHeard).toBe(false);
      }
    }
  );

  it.each(['blend', 'loop', 'filter', 'fade'] as const)('%s has no sudden jumps', (style) => {
    let previous = getMixState(create(style), -16);
    for (let beat = -15.95; beat <= 8; beat += 0.05) {
      const state = getMixState(create(style), beat);
      expect(Math.abs(state.crossfade - previous.crossfade)).toBeLessThan(0.05);
      for (const knob of ['high', 'mid', 'low', 'filter'] as const) {
        expect(Math.abs(state.incoming[knob] - previous.incoming[knob])).toBeLessThan(0.15);
        expect(Math.abs(state.outgoing[knob] - previous.outgoing[knob])).toBeLessThan(0.15);
      }
      previous = state;
    }
  });

  it.each(['blend', 'loop', 'filter'] as const)('%s makes room for the new vocals', (style) => {
    expect(getMixState(create(style), -16).outgoing.mid).toBeCloseTo(0);
    expect(getMixState(create(style), 0).outgoing.mid).toBeCloseTo(-0.25);
    expect(getMixState(create(style), 8).outgoing.mid).toBeCloseTo(-0.6);
  });

  it('keeps the old track looping under the new one for a while', () => {
    const states = [-9, -8, 0, 7, 8].map((beat) => getMixState(create('loop'), beat));
    expect(states.map(({ roll }) => roll)).toEqual([0, 8, 8, 8, 0]);
    expect(getMixState(create('loop'), 4).crossfade).toBe(0.5);
  });

  it('slows the record down to a stop before the next track hits', () => {
    const speeds = [-4, -3, -2, -1, -0.5].map((beat) => getMixState(create('brake'), beat).speed);
    expect(speeds[0]).toBe(1);
    expect(speeds[1]).toBe(1);
    expect(speeds[2]).toBeLessThan(0.7);
    expect(speeds[3]).toBeLessThan(speeds[2]!);
    expect(speeds[4]).toBe(0.02);
  });

  it('shortens the loop towards the drop', () => {
    const rolls = [-9, -8, -4, -2, 0].map((beat) => getMixState(create('drop'), beat).roll);
    expect(rolls).toEqual([0, 1, 0.5, 0.25, 0]);
  });
});

describe('shiftKey', () => {
  it('follows the pitch change caused by the tempo', () => {
    expect(shiftKey('8A', 0)).toBe('8A');
    expect(shiftKey('8A', 6)).toBe('3A');
    expect(shiftKey('8A', -6)).toBe('1A');
    expect(shiftKey('', 6)).toBe('');
  });
});
