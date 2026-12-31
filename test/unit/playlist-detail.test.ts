import { beforeEach, describe, expect, it, vi } from 'vitest';

import handler from '../../server/api/playlists/[id].get';

import type { H3Event } from 'h3';

const { aggregate, findLean, query } = vi.hoisted(() => {
  const query: { value: Record<string, string> } = { value: {} };
  vi.stubGlobal('defineEventHandler', (fn: unknown) => fn);
  vi.stubGlobal('useServerTranslation', () => ({ t: (key: string) => key }));
  vi.stubGlobal('getRouterParam', () => '507f1f77bcf86cd799439011');
  vi.stubGlobal('getQuery', () => query.value);
  vi.stubGlobal('createError', (input: { message: string }) => new Error(input.message));
  return { aggregate: vi.fn(), findLean: vi.fn(), query };
});

vi.mock('../../server/utils/session', () => ({
  useAppSession: () => Promise.resolve({ data: { accessToken: 'token', user: { sub: 'u1' } } })
}));
vi.mock('../../server/models/Playlist', () => ({
  PlaylistModel: { aggregate, findOne: () => ({ lean: findLean }) }
}));
vi.mock('../../server/models/User', () => ({
  UserModel: {
    find: () => ({ select: () => ({ lean: () => Promise.resolve([{ sub: 'u2', name: 'Two' }]) }) })
  }
}));

const items = ['a', 'b', 'c'].map((videoId) => ({
  videoId,
  title: videoId,
  artist: '',
  durationMs: 1000,
  addedAt: new Date(0),
  addedBy: 'u2'
}));
const playlist = {
  _id: '507f1f77bcf86cd799439011',
  userId: 'u1',
  name: 'Mix',
  collaborators: ['u2'],
  items,
  createdAt: new Date(0),
  updatedAt: new Date(0)
};
const event = { context: {} } as H3Event;

describe('GET /api/playlists/[id]', () => {
  beforeEach(() => {
    aggregate.mockReset();
    findLean.mockReset();
  });

  it('reads only the requested page but reports the whole playlist', async () => {
    query.value = { offset: '1', limit: '1' };
    aggregate.mockResolvedValue([
      { ...playlist, items: [items[1]], trackCount: 3, contributors: ['u2', 'u2', 'u2'] }
    ]);
    const detail = await handler(event);
    expect(findLean).not.toHaveBeenCalled();
    expect(aggregate.mock.calls[0]?.[0][1].$set.items).toEqual({ $slice: ['$items', 1, 1] });
    expect(detail.tracks.map(({ videoId }) => videoId)).toEqual(['b']);
    expect(detail.trackCount).toBe(3);
    expect(detail.trackIds).toEqual([]);
    expect(detail.collaborators?.[0]?.addedCount).toBe(3);
  });

  it('searches in the whole playlist', async () => {
    query.value = { limit: '50', search: 'c' };
    findLean.mockResolvedValue(playlist);
    const detail = await handler(event);
    expect(aggregate).not.toHaveBeenCalled();
    expect(detail.tracks.map(({ videoId }) => videoId)).toEqual(['c']);
    expect(detail.trackCount).toBe(1);
  });

  it('returns every id when no page is asked for', async () => {
    query.value = {};
    findLean.mockResolvedValue(playlist);
    expect((await handler(event)).trackIds).toEqual(['a', 'b', 'c']);
  });
});
