import { useApiUrl } from '@/composables/useApiUrl';
import { getAuthHeaders } from '@/utils/auth';

import type { TopTrackAggregated, TopArtistAggregated } from '../types/stats.types';

interface StatsResponse {
  year?: number;
  topTracks: TopTrackAggregated[];
  topArtists: TopArtistAggregated[];
  totalListenSeconds: number;
}

export const useStatsStore = defineStore('stats', () => {
  const year = ref<number>(getWrappedYear());
  const topTracks = ref<TopTrackAggregated[]>([]);
  const topArtists = ref<TopArtistAggregated[]>([]);
  const totalListeningSeconds = ref(0);
  const isLoading = ref(false);

  async function fetchStats() {
    if (isLoading.value) return;
    isLoading.value = true;
    try {
      const data = await $fetch<StatsResponse>(useApiUrl('/api/stats'), {
        headers: getAuthHeaders()
      });
      year.value = data.year ?? getWrappedYear();
      topTracks.value = data.topTracks;
      topArtists.value = data.topArtists;
      totalListeningSeconds.value = data.totalListenSeconds;
    } catch (err) {
      console.error('Failed to load stats', err);
    } finally {
      isLoading.value = false;
    }
  }

  return {
    year,
    topTracks,
    topArtists,
    totalListeningSeconds,
    isLoading,
    fetchStats
  };
});
