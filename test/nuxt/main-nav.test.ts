import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/features/auth/stores/useAuthStore';
import { useMainNav } from '@/features/core/composables/useMainNav';

import type { OAuthUser } from '@/features/auth/types/auth.types';

function signIn(roles: string[]): void {
  useAuthStore().user = { sub: 'u1', name: 'Test', roles } as unknown as OAuthUser;
}

describe('useMainNav', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterEach(() => {
    vi.useRealTimers();
    useAuthStore().user = null;
  });

  it('hides statistics outside the yearly recap season', () => {
    vi.setSystemTime(new Date(2026, 5, 10));
    signIn([]);
    expect(useMainNav().items.value.map(({ to }) => to)).toEqual([
      '/',
      '/search',
      '/library',
      '/dj'
    ]);
  });

  it('keeps the DJ deck out of the phone tabs', () => {
    signIn([]);
    expect(useMainNav().mobileItems.value.map(({ to }) => to)).not.toContain('/dj');
  });

  it.each([
    [new Date(2027, 0, 10), true],
    [new Date(2027, 2, 1), false]
  ])('marks the DJ deck as new only until March (%s)', (date, isNew) => {
    vi.setSystemTime(date);
    signIn([]);
    expect(useMainNav().items.value.find(({ to }) => to === '/dj')?.isNew).toBe(isNew);
  });

  it('marks statistics as new in January', () => {
    vi.setSystemTime(new Date(2027, 0, 10));
    signIn([]);
    expect(useMainNav().items.value.at(-1)).toMatchObject({ to: '/stats', isNew: true });
  });

  it('always offers statistics to developers', () => {
    vi.setSystemTime(new Date(2026, 5, 10));
    signIn(['developer']);
    expect(useMainNav().mobileItems.value.at(-1)).toMatchObject({ to: '/stats', isNew: false });
  });
});
