import type { SearchResult } from '@/features/search/types/search.types';
import type { ArtistImageMap, UseArtistImages } from '../types/stats.types';

const PARALLEL_REQUESTS = 4;

export function useArtistImages(): UseArtistImages {
  const images = useState<ArtistImageMap>('stats-artist-images', () => ({}));
  const requested = useState<string[]>('stats-artist-images-requested', () => []);

  async function loadOne(name: string): Promise<void> {
    try {
      const results = await $fetch<SearchResult[]>(
        useApiUrl(`/api/search?q=${encodeURIComponent(name)}&type=artist`)
      );
      images.value[name] = (Array.isArray(results) && results[0]?.thumbnailUrl) || '';
    } catch {
      images.value[name] = '';
      requested.value = requested.value.filter((item) => item !== name);
    }
  }

  async function load(names: string[]): Promise<void> {
    const queue = names.filter((name) => !requested.value.includes(name));
    requested.value = [...requested.value, ...queue];

    async function work(): Promise<void> {
      let name = queue.shift();
      while (name !== undefined) {
        await loadOne(name);
        name = queue.shift();
      }
    }

    await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, work));
  }

  return { images, load };
}
