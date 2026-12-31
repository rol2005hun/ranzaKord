import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getRequiredAccess, hasAppAccess } from '../../server/utils/access';

const { lean } = vi.hoisted(() => ({ lean: vi.fn() }));

vi.mock('../../server/models/User', () => ({
  UserModel: { findOne: () => ({ select: () => ({ lean }) }) }
}));

describe('getRequiredAccess', () => {
  it.each(['/', '/login', '/auth/callback?code=1', '/up'])('leaves the page %s open', (path) => {
    expect(getRequiredAccess(path)).toBe('public');
  });

  it.each(['/api/up', '/api/health', '/api/updater?target=windows'])(
    'leaves the endpoint %s open',
    (path) => {
      expect(getRequiredAccess(path)).toBe('public');
    }
  );

  it('asks for a ticket on the audio stream', () => {
    expect(getRequiredAccess('/api/stream?v=abc')).toBe('stream');
    expect(getRequiredAccess('/api/stream/ticket')).toBe('member');
  });

  it('lets a signed-in user without access read only their own account', () => {
    expect(getRequiredAccess('/api/me')).toBe('session');
    expect(getRequiredAccess('/api/me/playback')).toBe('member');
  });

  it.each([
    '/api/upload/image',
    '/api/stream/stats',
    '/api/search?q=abc',
    '/api/search/related?videoId=abc',
    '/api/home/featured-tracks',
    '/api/user/profile?id=u1',
    '/api/playlists'
  ])('requires access for %s', (path) => {
    expect(getRequiredAccess(path)).toBe('member');
  });
});

describe('hasAppAccess', () => {
  beforeEach(() => {
    lean.mockReset();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('accepts only an explicit grant', async () => {
    lean.mockResolvedValueOnce({ hasAccess: false });
    expect(await hasAppAccess('u1')).toBe(false);
    lean.mockResolvedValueOnce(null);
    expect(await hasAppAccess('u1')).toBe(false);
    lean.mockResolvedValueOnce({ hasAccess: true });
    expect(await hasAppAccess('u1')).toBe(true);
  });

  it('asks the database again a minute after a grant', async () => {
    lean.mockResolvedValue({ hasAccess: true });
    expect(await hasAppAccess('u2')).toBe(true);
    lean.mockResolvedValue({ hasAccess: false });
    expect(await hasAppAccess('u2')).toBe(true);
    vi.advanceTimersByTime(60_000);
    expect(await hasAppAccess('u2')).toBe(false);
    expect(lean).toHaveBeenCalledTimes(2);
  });
});
