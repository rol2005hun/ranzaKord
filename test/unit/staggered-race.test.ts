import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { raceStaggered } from '../../server/utils/staggeredRace';
import { sortByWins } from '../../server/utils/streamClientRanking';

vi.mock('../../server/models/StreamSpeedStat', () => ({ StreamSpeedStat: {} }));

const OPTIONS = { initialCount: 2, batchSize: 3, delayMs: 700 };
const pending = (): Promise<string> => new Promise(() => {});

describe('raceStaggered', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts only the first tasks when one of them is quick', async () => {
    const reserve = vi.fn(pending);
    const quick = (): Promise<string> => Promise.resolve('quick');
    await expect(raceStaggered([quick, pending, reserve], OPTIONS)).resolves.toBe('quick');
    await vi.advanceTimersByTimeAsync(5000);
    expect(reserve).not.toHaveBeenCalled();
  });

  it('starts the reserve after the delay', async () => {
    const reserve = vi.fn(() => Promise.resolve('reserve'));
    const race = raceStaggered([pending, pending, reserve], OPTIONS);
    await vi.advanceTimersByTimeAsync(699);
    expect(reserve).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await expect(race).resolves.toBe('reserve');
  });

  it('starts the reserve at once when a task fails', async () => {
    const failing = (): Promise<string> => Promise.reject(new Error('failed'));
    const reserve = (): Promise<string> => Promise.resolve('reserve');
    await expect(raceStaggered([failing, pending, reserve], OPTIONS)).resolves.toBe('reserve');
  });

  it('rejects when every task fails', async () => {
    const failing = (): Promise<string> => Promise.reject(new Error('failed'));
    await expect(raceStaggered(Array(7).fill(failing), OPTIONS)).rejects.toThrow('Every task');
    await expect(raceStaggered([], OPTIONS)).rejects.toThrow('no task');
  });
});

describe('sortByWins', () => {
  it('puts the most successful clients first and keeps the order of the rest', () => {
    const specs = ['A', 'B', 'C', 'D'].map((client) => ({ client }));
    const sorted = sortByWins(specs, new Map([['C', 5]]));
    expect(sorted.map(({ client }) => client)).toEqual(['C', 'A', 'B', 'D']);
  });
});
