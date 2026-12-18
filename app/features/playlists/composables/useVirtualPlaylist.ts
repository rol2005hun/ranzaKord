import type {
  PlaylistTrack,
  UseVirtualPlaylistOptions,
  UseVirtualPlaylistReturn,
  VirtualPlaylistVisibleItem
} from '@/features/playlists/types/playlists.types';

export function useVirtualPlaylist({
  trackCount,
  fetchChunk,
  chunkSize = 50,
  itemHeight = 57,
  debounceMs = 200
}: UseVirtualPlaylistOptions): UseVirtualPlaylistReturn {
  const virtualTracks = ref<(PlaylistTrack | null)[]>([]);
  const containerRef = ref<HTMLElement | null>(null);
  const scrollTop = ref(0);
  const visibleCount = ref(10);
  const isLoadingChunk = ref(false);
  const loadingChunks = new Set<number>();
  const overscan = 3;

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let generation = 0;

  function resetVirtualChunks(): void {
    generation++;
    loadingChunks.clear();
    isLoadingChunk.value = false;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  }

  watch(
    trackCount,
    (count) => {
      const current = virtualTracks.value.length;
      if (count > current) {
        virtualTracks.value = [...virtualTracks.value, ...Array(count - current).fill(null)];
      } else if (count < current) {
        virtualTracks.value = virtualTracks.value.slice(0, count);
      }
    },
    { immediate: true }
  );

  const totalHeight = computed(() => trackCount.value * itemHeight);

  const startIndex = computed(() =>
    Math.max(0, Math.floor(scrollTop.value / itemHeight) - overscan)
  );

  const endIndex = computed(() =>
    Math.min(
      trackCount.value - 1,
      Math.floor(scrollTop.value / itemHeight) + visibleCount.value + overscan
    )
  );

  const offsetY = computed(() => startIndex.value * itemHeight);

  const visibleItems = computed(() => {
    const items: VirtualPlaylistVisibleItem[] = [];
    for (let i = startIndex.value; i <= endIndex.value; i++) {
      items.push({ index: i, track: virtualTracks.value[i] ?? null });
    }
    return items;
  });

  function getChunkStart(index: number): number {
    return Math.floor(index / chunkSize) * chunkSize;
  }

  function getMissingChunks(start: number, end: number): number[] {
    const chunks = new Set<number>();
    for (let i = start; i <= end; i++) {
      if (virtualTracks.value[i] === null) {
        chunks.add(getChunkStart(i));
      }
    }
    return [...chunks].filter((c) => !loadingChunks.has(c));
  }

  async function loadMissingChunks(start: number, end: number): Promise<void> {
    const missing = getMissingChunks(start, end);
    if (missing.length === 0) return;

    const requestGeneration = generation;
    isLoadingChunk.value = true;

    await Promise.all(
      missing.map(async (chunkStart) => {
        loadingChunks.add(chunkStart);
        try {
          const tracks = await fetchChunk(chunkStart, chunkSize);
          if (requestGeneration !== generation) return;
          tracks.forEach((track, i) => {
            const idx = chunkStart + i;
            if (idx < virtualTracks.value.length) {
              virtualTracks.value[idx] = track;
            }
          });
        } finally {
          if (requestGeneration === generation) {
            loadingChunks.delete(chunkStart);
          }
        }
      })
    );

    if (requestGeneration === generation) {
      isLoadingChunk.value = loadingChunks.size > 0;
    }
  }

  function triggerLoad(): void {
    loadMissingChunks(startIndex.value, endIndex.value);
  }

  function onScroll(event: Event): void {
    const el = event.target as HTMLElement;
    const offset = containerRef.value?.offsetTop || 0;
    scrollTop.value = Math.max(0, el.scrollTop - offset);

    const containerHeight = el.clientHeight || window.innerHeight;
    visibleCount.value = Math.max(10, Math.ceil(containerHeight / itemHeight));

    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      triggerLoad();
    }, debounceMs);
  }

  watch(containerRef, (el, _, onCleanup) => {
    if (!el) return;

    const scrollArea =
      (el.closest('.music-page__scroll-area') as HTMLElement | null) ||
      (el.closest('.music-layout__main') as HTMLElement | null);

    const syncDimensions = (): void => {
      const targetArea =
        scrollArea ||
        (el.closest('.music-page__scroll-area') as HTMLElement | null) ||
        (el.closest('.music-layout__main') as HTMLElement | null);
      const containerHeight = targetArea?.clientHeight || window.innerHeight;
      visibleCount.value = Math.max(10, Math.ceil(containerHeight / itemHeight));
      if (targetArea) {
        const offset = el.offsetTop || 0;
        const actualScroll = Math.max(0, targetArea.scrollTop - offset);
        if (Math.abs(actualScroll - scrollTop.value) > 2) {
          scrollTop.value = actualScroll;
        }
      }
      triggerLoad();
    };

    syncDimensions();
    const rafId = requestAnimationFrame(syncDimensions);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && scrollArea) {
      resizeObserver = new ResizeObserver(() => {
        const containerHeight = scrollArea.clientHeight || window.innerHeight;
        const nextVisible = Math.max(10, Math.ceil(containerHeight / itemHeight));
        if (nextVisible !== visibleCount.value) {
          visibleCount.value = nextVisible;
          triggerLoad();
        }
      });
      resizeObserver.observe(scrollArea);
    }

    onCleanup(() => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
    });
  });

  onMounted(() => {
    visibleCount.value = Math.max(10, Math.ceil(window.innerHeight / itemHeight));
    triggerLoad();
  });

  onBeforeUnmount(() => {
    resetVirtualChunks();
  });

  return {
    virtualTracks,
    containerRef,
    visibleItems,
    totalHeight,
    offsetY,
    onScroll,
    resetVirtualChunks,
    isLoadingChunk,
    scrollTop,
    visibleCount,
    overscan
  };
}
