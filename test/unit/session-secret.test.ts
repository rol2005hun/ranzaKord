import { afterEach, describe, expect, it, vi } from 'vitest';

import { getSessionSecret } from '../../server/utils/sessionSecret';

const VALID = 'a'.repeat(32);

describe('getSessionSecret', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it.each(['', 'short', 'dev-secret-min-32-characters-long'])('refuses "%s"', (sessionSecret) => {
    vi.stubEnv('NUXT_SESSION_SECRET', '');
    vi.stubGlobal('useRuntimeConfig', () => ({ sessionSecret }));
    expect(() => getSessionSecret()).toThrow('NUXT_SESSION_SECRET');
  });

  it('returns a proper secret', () => {
    vi.stubGlobal('useRuntimeConfig', () => ({ sessionSecret: VALID }));
    expect(getSessionSecret()).toBe(VALID);
  });
});
