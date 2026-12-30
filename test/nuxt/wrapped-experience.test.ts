import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime';
import { afterEach, describe, expect, it } from 'vitest';

import type { VueWrapper } from '@vue/test-utils';
import type { StatsCommunity, StatsOverview } from '@/features/stats/types/stats.types';

import WrappedExperience from '@/features/stats/components/WrappedExperience.vue';

registerEndpoint('/api/search', () => []);

const overview: StatsOverview = {
  totalPlays: 40,
  uniqueTracks: 12,
  uniqueArtists: 6,
  totalSkips: 2,
  loyaltyRate: 95,
  peakMonth: 5,
  persona: 'connoisseur',
  rhythm: {
    longestStreakDays: 3,
    activeDaysCount: 9,
    peakHour: 21,
    timeOfDayPersona: 'eveningChiller',
    peakDayOfWeek: 5
  }
};
const community: StatsCommunity = {
  rank: 2,
  totalUsers: 10,
  topPercentile: 20,
  averageListenSeconds: 3600,
  leaderboard: []
};
const topTracks = ['A', 'B'].map((title, index) => ({
  trackId: title,
  title,
  artist: `Artist ${title}`,
  playCount: 10 - index,
  durationSeconds: 200
}));
const topArtists = ['Artist A', 'Artist B'].map((name) => ({ name, playCount: 5 }));

let wrapper: VueWrapper;

async function open(props: Record<string, unknown> = {}): Promise<HTMLElement> {
  wrapper = await mountSuspended(WrappedExperience, {
    props: {
      year: 2026,
      topTracks,
      topArtists,
      totalListeningSeconds: 7200,
      overview,
      community,
      ...props
    }
  });
  return document.querySelector<HTMLElement>('#wrapped-experience')!;
}

function countSegments(root: HTMLElement): number {
  return root.querySelectorAll('.wrapped-experience__segment').length;
}

async function press(key: string): Promise<void> {
  document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  await nextTick();
}

describe('WrappedExperience', () => {
  afterEach(() => wrapper.unmount());

  it('shows every page when there is data for it', async () => {
    const root = await open();
    expect(countSegments(root)).toBe(11);
    expect(root.textContent).toContain('2026');
  });

  it('leaves out the pages without data', async () => {
    const root = await open({
      topTracks: topTracks.slice(0, 1),
      topArtists: [],
      overview: { ...overview, rhythm: undefined },
      community: { ...community, totalUsers: 1 }
    });
    expect(countSegments(root)).toBe(5);
  });

  it('moves with the arrow keys and stops at both ends', async () => {
    const root = await open();
    const current = (): number =>
      root.querySelectorAll('.wrapped-experience__segment--done').length;
    await press('ArrowLeft');
    expect(current()).toBe(1);
    await press('ArrowRight');
    await press('ArrowRight');
    expect(current()).toBe(3);
    for (let step = 0; step < 15; step += 1) await press('ArrowRight');
    expect(current()).toBe(11);
    expect(root.querySelector('#wrapped-next-btn')).toBeNull();
  });

  it('starts from the first page button and closes with Escape', async () => {
    const root = await open();
    root.querySelector<HTMLButtonElement>('#wrapped-start-btn')!.click();
    await nextTick();
    expect(root.querySelectorAll('.wrapped-experience__segment--done')).toHaveLength(2);
    await press('Escape');
    expect(wrapper.emitted('close')).toHaveLength(1);
  });
});
