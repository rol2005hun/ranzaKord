import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/features/auth/stores/useAuthStore';
import { useNewReleasesStore } from '@/features/home/stores/useNewReleasesStore';
import { formatReleaseAge } from '@/features/home/utils/releaseAge';

import type { OAuthUser } from '@/features/auth/types/auth.types';
import type { NewRelease } from '@/features/home/types/home.types';

import HomeReleaseCard from '@/features/home/components/HomeReleaseCard.vue';

const releases: NewRelease[] = ['a', 'b'].map((id) => ({
  id,
  type: 'album',
  title: `Album ${id}`,
  artist: 'Azahriah',
  thumbnailUrl: '',
  releasedAt: '2026-12-30T10:00:00.000Z'
}));
const respond = vi.fn(() => ({ releases, isComplete: true }));

registerEndpoint('/api/home/new-releases', () => respond());

describe('new releases on the home page', () => {
  beforeEach(() => {
    localStorage.clear();
    respond.mockClear();
    useAuthStore().user = {
      sub: `u${Math.random()}`,
      name: 'Test',
      roles: []
    } as unknown as OAuthUser;
  });

  afterEach(() => {
    useAuthStore().user = null;
  });

  it('loads once and remembers what was already seen', async () => {
    const store = useNewReleasesStore();
    await store.load();
    await store.load();
    expect(respond).toHaveBeenCalledTimes(1);
    expect(store.unseenIds).toEqual(['a', 'b']);

    store.markSeen();
    expect(store.hasUnseen).toBe(false);
    expect(localStorage.getItem(`new-releases-seen:${useAuthStore().currentUser?.sub}`)).toBe(
      '["a","b"]'
    );
  });

  it('links to the album and plays it from the button', async () => {
    const release = releases[0] as NewRelease;
    const wrapper = await mountSuspended(HomeReleaseCard, { props: { release, isUnseen: true } });
    expect(wrapper.find('.release-card__title').attributes('href')).toBe('/album/a');
    expect(wrapper.find('.release-card__dot').exists()).toBe(true);
    await wrapper.find('.release-card__play').trigger('click');
    expect(wrapper.emitted('play')).toEqual([[release]]);
  });

  it('tells the age in days, then in weeks', () => {
    const now = new Date(2026, 11, 31, 12).getTime();
    const ago = (days: number): string => new Date(2026, 11, 31 - days, 20).toISOString();
    expect(formatReleaseAge(ago(0), 'hu', now)).toBe('ma');
    expect(formatReleaseAge(ago(1), 'hu', now)).toBe('tegnap');
    expect(formatReleaseAge(ago(5), 'en', now)).toBe('5 days ago');
    expect(formatReleaseAge(ago(21), 'en', now)).toBe('3 weeks ago');
  });
});
