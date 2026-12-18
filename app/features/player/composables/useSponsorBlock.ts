import type { SkipSegment, SponsorBlockApiResponse } from '@/features/player/types/player.types';

const currentSegments = ref<SkipSegment[]>([]);
const isLoading = ref<boolean>(false);
const cache = new Map<string, SkipSegment[]>();
const MAX_SEGMENT_CACHE_ENTRIES = 200;

function storeSegmentsCache(videoId: string, segments: SkipSegment[]): void {
  if (cache.has(videoId)) {
    cache.delete(videoId);
  } else if (cache.size >= MAX_SEGMENT_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(videoId, segments);
}

export function useSponsorBlock() {
  async function fetchSegments(videoId: string, setActive = true): Promise<SkipSegment[]> {
    if (!videoId) {
      if (setActive) {
        currentSegments.value = [];
      }
      return [];
    }

    if (cache.has(videoId)) {
      const cached = cache.get(videoId) || [];
      cache.delete(videoId);
      cache.set(videoId, cached);
      if (setActive) {
        currentSegments.value = cached;
      }
      return cached;
    }

    isLoading.value = true;
    try {
      const data = await $fetch<SponsorBlockApiResponse>(
        useApiUrl(`/api/sponsorblock?v=${encodeURIComponent(videoId)}`)
      );
      const segs = data?.segments || [];
      storeSegmentsCache(videoId, segs);
      if (setActive) {
        currentSegments.value = segs;
      }
      return segs;
    } catch {
      if (setActive) {
        currentSegments.value = [];
      }
      return [];
    } finally {
      isLoading.value = false;
    }
  }

  function preloadSegments(videoId: string): void {
    if (!videoId) return;
    fetchSegments(videoId, false).catch(() => {});
  }

  function clearSegments(): void {
    currentSegments.value = [];
  }

  function getCachedSegments(videoId: string): SkipSegment[] | null {
    return cache.get(videoId) ?? null;
  }

  function getIntroSkip(videoId: string): number {
    const segs = cache.get(videoId);
    if (!segs || segs.length === 0) return 0;
    for (const [start, end] of segs) {
      if (start <= 1.5 && end > start) {
        return end + 0.05;
      }
    }
    return 0;
  }

  function shouldSkip(currentTime: number): number | null {
    for (const [start, end] of currentSegments.value) {
      if (currentTime >= start && currentTime < end - 0.25) {
        return end + 0.05;
      }
    }
    return null;
  }

  function resetCache(): void {
    cache.clear();
    currentSegments.value = [];
    isLoading.value = false;
  }

  return {
    segments: currentSegments,
    isLoading,
    fetchSegments,
    preloadSegments,
    clearSegments,
    getCachedSegments,
    getIntroSkip,
    shouldSkip,
    resetCache
  };
}
