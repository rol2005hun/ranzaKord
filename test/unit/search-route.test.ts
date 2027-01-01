import { beforeEach, describe, expect, it, vi } from 'vitest';

import handler from '../../server/api/search.get';

import type { H3Event } from 'h3';
import type { CategorizedSearchResults } from '../../app/features/search/types/search.types';

const { query, search } = vi.hoisted(() => {
  const query: { value: Record<string, string> } = { value: {} };
  const search = vi.fn();
  vi.stubGlobal('defineEventHandler', (fn: unknown) => fn);
  vi.stubGlobal('useServerTranslation', () => ({ t: (key: string) => key }));
  vi.stubGlobal('getQuery', () => query.value);
  vi.stubGlobal('createInnertube', () => Promise.resolve({ music: { search } }));
  return { query, search };
});

vi.mock('#shared/utils/rank', () => ({ resolveUserRank: () => undefined }));
vi.mock('../../server/utils/session', () => ({
  useAppSession: () => Promise.resolve({ data: {} })
}));
vi.mock('../../server/models/User', () => ({
  UserModel: {
    find: () => ({
      select: () => ({ limit: () => ({ lean: () => Promise.resolve([]) }) })
    })
  }
}));

const event = {} as H3Event;

function createItem(itemType: string, id: string) {
  return { type: 'MusicResponsiveListItem', item_type: itemType, id, title: id };
}

const mixed = [
  createItem('video', 'lyrics'),
  createItem('song', 'official'),
  createItem('non_music_track', 'episode'),
  createItem('podcast_show', 'podcast'),
  createItem('album', 'record'),
  createItem('artist', 'singer'),
  {
    ...createItem('artist', 'uploader'),
    endpoint: {
      payload: {
        browseEndpointContextSupportedConfigs: {
          browseEndpointContextMusicConfig: { pageType: 'MUSIC_PAGE_TYPE_USER_CHANNEL' }
        }
      }
    }
  }
];

async function getOverview(full = ''): Promise<CategorizedSearchResults> {
  query.value = { q: 'test', full };
  return (await handler(event)) as CategorizedSearchResults;
}

function getIds(items: { id: string }[] = []): string[] {
  return items.map(({ id }) => id);
}

describe('GET /api/search', () => {
  beforeEach(() => {
    search.mockReset();
    search.mockImplementation((_: string, options?: { type: string }) =>
      Promise.resolve({
        contents: [
          { contents: options ? [createItem(options.type, `more-${options.type}`)] : mixed }
        ]
      })
    );
  });

  it('keeps videos apart from official songs and leaves podcasts out', async () => {
    const result = await getOverview();
    expect(getIds(result.songs)).toEqual(['official']);
    expect(getIds(result.videos)).toEqual(['lyrics']);
    expect(getIds(result.albums)).toEqual(['record']);
    expect(getIds(result.artists)).toEqual(['singer']);
    expect(getIds(result.channels)).toEqual(['uploader']);
    expect(result.videos?.[0]?.type).toBe('video');
    expect(result.topResult?.id).toBe('official');
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('fills every section when the whole overview is asked for', async () => {
    const result = await getOverview('1');
    expect(getIds(result.songs)).toEqual(['official', 'more-song']);
    expect(getIds(result.videos)).toEqual(['lyrics', 'more-video']);
    expect(getIds(result.artists)).toEqual(['singer', 'more-artist']);
    expect(search).toHaveBeenCalledTimes(5);
  });

  it('does not take a section title for the type of its items', async () => {
    search.mockResolvedValue({
      contents: [{ title: 'My favorite song', contents: [createItem('video', 'clip')] }]
    });
    const result = await getOverview();
    expect(result.songs).toEqual([]);
    expect(result.topResult).toMatchObject({ id: 'clip', type: 'video' });
  });
});
