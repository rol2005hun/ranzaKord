import { mockNuxtImport } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetStreamTicket, signStreamUrl } from '@/features/player/utils/streamUrl';

const fetchMock = vi.hoisted(() => vi.fn());
mockNuxtImport('$fetch', () => fetchMock);

const HOUR_MS = 60 * 60 * 1000;

function signIn(sub: string): void {
  useAuthStore().setUser({ sub, name: sub, email: `${sub}@example.com`, hasAccess: true });
}

describe('signStreamUrl', () => {
  beforeEach(() => {
    let count = 0;
    fetchMock.mockReset();
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes('/api/stream/ticket')
          ? { ticket: `t${++count}`, expiresInMs: 24 * HOUR_MS }
          : null
      )
    );
    resetStreamTicket();
    signIn('u1');
  });

  afterEach(() => {
    vi.useRealTimers();
    useAuthStore().setUser(null);
  });

  it('asks for one ticket and reuses it', async () => {
    const urls = await Promise.all([
      signStreamUrl('/api/stream?v=a'),
      signStreamUrl('/api/stream?v=b')
    ]);
    expect(urls).toEqual(['/api/stream?v=a&ticket=t1', '/api/stream?v=b&ticket=t1']);
  });

  it('replaces the ticket well before it expires', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const url = await signStreamUrl('/api/stream?v=a&type=video');
    vi.setSystemTime(Date.now() + 13 * HOUR_MS);
    expect(await signStreamUrl(url)).toBe('/api/stream?v=a&type=video&ticket=t2');
  });

  it('never reuses the ticket of another user', async () => {
    await signStreamUrl('/api/stream?v=a');
    signIn('u2');
    expect(await signStreamUrl('/api/stream?v=a')).toBe('/api/stream?v=a&ticket=t2');
  });

  it('leaves the address unsigned when no ticket is available', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    expect(await signStreamUrl('/api/stream?v=a')).toBe('/api/stream?v=a');
    useAuthStore().setUser(null);
    expect(await signStreamUrl('/api/stream?v=a')).toBe('/api/stream?v=a');
  });
});
