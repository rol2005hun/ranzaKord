import type { CachedChunk, ChunkBlock } from '../types/stream.server.types';

export function getChunkBlock(start: number, blockSize: number, contentLength: number): ChunkBlock {
  const blockStart = Math.floor(start / blockSize) * blockSize;
  return { start: blockStart, end: Math.min(blockStart + blockSize, contentLength) - 1 };
}

export function createChunkCache<T extends CachedChunk>(maxBytes: number) {
  const chunks = new Map<string, T>();
  const pending = new Map<string, Promise<T>>();
  let storedBytes = 0;

  function store(key: string, chunk: T): void {
    const size = chunk.buffer?.byteLength ?? 0;
    if (size === 0 || size > maxBytes) return;
    chunks.set(key, chunk);
    storedBytes += size;
    for (const [oldestKey, oldest] of chunks) {
      if (storedBytes <= maxBytes) return;
      chunks.delete(oldestKey);
      storedBytes -= oldest.buffer?.byteLength ?? 0;
    }
  }

  async function load(key: string, download: () => Promise<T>): Promise<T> {
    try {
      const chunk = await download();
      store(key, chunk);
      return chunk;
    } finally {
      pending.delete(key);
    }
  }

  function get(key: string, download: () => Promise<T>): Promise<T> {
    const saved = chunks.get(key);
    if (saved) {
      chunks.delete(key);
      chunks.set(key, saved);
      return Promise.resolve(saved);
    }
    const running = pending.get(key) ?? load(key, download);
    pending.set(key, running);
    return running;
  }

  return { get };
}
