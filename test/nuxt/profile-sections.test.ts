import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';

import ProfileConnections from '@/features/profile/components/ProfileConnections.vue';
import ProfileYear from '@/features/profile/components/ProfileYear.vue';

const mockFetch = vi.hoisted(() => vi.fn());
mockNuxtImport('$fetch', () => mockFetch);

function createPeople(count: number): { sub: string; name: string; picture: string }[] {
  return Array.from({ length: count }, (_, index) => ({
    sub: `user-${index}`,
    name: `Person ${index}`,
    picture: ''
  }));
}

describe('ProfileConnections', () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it('lists at most eight people and offers the full list', async () => {
    mockFetch.mockResolvedValue({ users: createPeople(10), anonymousCount: 0 });
    const wrapper = await mountSuspended(ProfileConnections, {
      props: { userId: 'me', type: 'following', count: 10 }
    });
    await flushPromises();

    expect(wrapper.findAll('.profile-connections__person')).toHaveLength(8);
    await wrapper.find('.profile-connections__all').trigger('click');
    expect(wrapper.emitted('showAll')).toHaveLength(1);
  });

  it('hides the full list button when everyone is visible', async () => {
    mockFetch.mockResolvedValue({ users: createPeople(2), anonymousCount: 0 });
    const wrapper = await mountSuspended(ProfileConnections, {
      props: { userId: 'me', type: 'followers', count: 2 }
    });
    await flushPromises();

    expect(wrapper.findAll('.profile-connections__person')).toHaveLength(2);
    expect(wrapper.find('.profile-connections__all').exists()).toBe(false);
  });

  it('renders nothing without connections', async () => {
    const wrapper = await mountSuspended(ProfileConnections, {
      props: { userId: 'nobody', type: 'followers', count: 0 }
    });
    await flushPromises();

    expect(mockFetch).not.toHaveBeenCalled();
    expect(wrapper.find('.profile-connections').exists()).toBe(false);
  });
});

describe('ProfileYear', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    useStatsStore().$dispose();
  });

  it('shows listening time and plays once there is history', async () => {
    mockFetch.mockResolvedValue({
      year: 2026,
      topTracks: [],
      topArtists: [],
      totalListenSeconds: 7200,
      overview: { totalPlays: 42, uniqueTracks: 9, uniqueArtists: 5, totalSkips: 0 }
    });
    const wrapper = await mountSuspended(ProfileYear);
    await flushPromises();

    const values = wrapper.findAll('.profile-year__value').map((value) => value.text());
    expect(values).toEqual(['2', '42', '5']);
    expect(wrapper.find('.profile-year__link').attributes('href')).toBe('/stats');
  });
});
