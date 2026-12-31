import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createStreamTicket } from '../../server/utils/streamTicket';

const SECRET = 'a-test-secret-with-32-characters';

const { config, hasAccess, session } = vi.hoisted(() => {
  const config = { sessionSecret: '' };
  const session = { data: {} as Record<string, unknown> };
  Object.assign(globalThis, {
    defineEventHandler: (handler: unknown) => handler,
    getQuery: (event: { path: string }) =>
      Object.fromEntries(new URL(event.path, 'http://localhost').searchParams),
    createError: (options: { statusCode: number }) => Object.assign(new Error('http'), options),
    useRuntimeConfig: () => config,
    useServerTranslation: () => ({ t: (key: string) => key }),
    useAppSession: () => Promise.resolve(session)
  });
  return { config, hasAccess: vi.fn(), session };
});

vi.mock('../../server/models/User', () => ({
  UserModel: {
    findOne: ({ sub }: { sub: string }) => ({
      select: () => ({ lean: () => Promise.resolve({ hasAccess: hasAccess(sub) }) })
    })
  }
}));

vi.mock('../../server/utils/sessionSecret', () => ({
  getSessionSecret: () => config.sessionSecret
}));

async function openPath(path: string): Promise<number> {
  const { default: handler } = await import('../../server/middleware/auth');
  const run = handler as unknown as (event: { method: string; path: string }) => Promise<void>;
  try {
    await run({ method: 'GET', path });
    return 200;
  } catch (error) {
    return (error as { statusCode: number }).statusCode;
  }
}

describe('audio stream access', () => {
  beforeEach(() => {
    config.sessionSecret = SECRET;
    session.data = {};
    hasAccess.mockReset();
    hasAccess.mockImplementation((sub: string) => sub === 'member');
  });

  it('plays with the ticket of a user who has access', async () => {
    const ticket = createStreamTicket('member', SECRET);
    expect(await openPath(`/api/stream?v=a&ticket=${ticket}`)).toBe(200);
  });

  it('refuses the ticket of a user whose access was taken away', async () => {
    const ticket = createStreamTicket('blocked', SECRET);
    expect(await openPath(`/api/stream?v=a&ticket=${ticket}`)).toBe(403);
  });

  it('refuses a request without a ticket or a session', async () => {
    expect(await openPath('/api/stream?v=a')).toBe(401);
    expect(await openPath('/api/stream?v=a&ticket=wrong')).toBe(401);
  });

  it('plays with a browser session when the ticket is missing', async () => {
    session.data = { accessToken: 'x', user: { sub: 'member' } };
    expect(await openPath('/api/stream?v=a')).toBe(200);
    session.data = { accessToken: 'x', user: { sub: 'blocked' } };
    expect(await openPath('/api/stream?v=a')).toBe(403);
  });
});
