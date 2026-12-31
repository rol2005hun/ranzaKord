import { describe, expect, it, vi } from 'vitest';

import { createChunkCache, getChunkBlock } from '../../server/utils/chunkCache';

import type { CachedChunk } from '../../server/types/stream.server.types';

const toChunk = (size: number): CachedChunk => ({ buffer: new Uint8Array(size) });

describe('chunk cache', () => {
  it('maps every position to the same block', () => {
    expect(getChunkBlock(0, 100, 250)).toEqual({ start: 0, end: 99 });
    expect(getChunkBlock(199, 100, 250)).toEqual({ start: 100, end: 199 });
    expect(getChunkBlock(210, 100, 250)).toEqual({ start: 200, end: 249 });
  });

  it('downloads once for everyone, also at the same moment', async () => {
    const cache = createChunkCache(100);
    const download = vi.fn(() => Promise.resolve(toChunk(10)));
    const [first, second] = await Promise.all([cache.get('a', download), cache.get('a', download)]);
    expect(first).toBe(second);
    expect(await cache.get('a', download)).toBe(first);
    expect(download).toHaveBeenCalledOnce();
  });

  it('drops the chunk that was not used for the longest time', async () => {
    const cache = createChunkCache(25);
    const download = vi.fn(() => Promise.resolve(toChunk(10)));
    for (const key of ['a', 'b', 'a', 'c']) await cache.get(key, download);
    expect(download).toHaveBeenCalledTimes(3);
    await cache.get('a', download);
    expect(download).toHaveBeenCalledTimes(3);
    await cache.get('b', download);
    expect(download).toHaveBeenCalledTimes(4);
  });

  it('tries again after a failed download', async () => {
    const cache = createChunkCache(100);
    await cache.get('a', () => Promise.resolve({}));
    await expect(cache.get('a', () => Promise.reject(new Error('offline')))).rejects.toThrow();
    expect(await cache.get('a', () => Promise.resolve(toChunk(5)))).toEqual(toChunk(5));
  });
});
