import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { resolveUserRank } from '#shared/utils/rank';

import RankBadge from '@/components/shared/RankBadge.vue';

describe('resolveUserRank', () => {
  it.each([
    [['user', 'Dev'], 'developer'],
    [['developer', 'ranzaKreator'], 'creator'],
    [['user', 'admin'], undefined],
    [undefined, undefined]
  ])('reads %j as %s', (roles, rank) => {
    expect(resolveUserRank(roles)).toBe(rank);
  });
});

describe('RankBadge', () => {
  it('names each rank and hides without one', async () => {
    const creator = await mountSuspended(RankBadge, { props: { rank: 'creator' } });
    const developer = await mountSuspended(RankBadge, { props: { rank: 'developer' } });
    const none = await mountSuspended(RankBadge);

    expect(creator.find('.rank-badge--creator').attributes('aria-label')).toBe('ranzaKreator');
    expect(developer.find('.rank-badge--developer').attributes('aria-label')).toBe('Developer');
    expect(none.find('.rank-badge').exists()).toBe(false);
  });
});
