import { useApiUrl } from '@/composables/useApiUrl';
import { getAuthHeaders } from '@/utils/auth';

import type {
  StatsCommunity,
  StatsOverview,
  StatsResponse,
  TopArtistAggregated,
  TopTrackAggregated
} from '../types/stats.types';

const DEFAULT_OVERVIEW: StatsOverview = {
  totalPlays: 0,
  uniqueTracks: 0,
  uniqueArtists: 0,
  totalSkips: 0,
  loyaltyRate: 100,
  peakMonth: null,
  persona: 'connoisseur'
};

const DEFAULT_COMMUNITY: StatsCommunity = {
  rank: 1,
  totalUsers: 0,
  topPercentile: 100,
  averageListenSeconds: 0,
  leaderboard: []
};

export const useStatsStore = defineStore('stats', () => {
  const year = ref<number>(getWrappedYear());
  const topTracks = ref<TopTrackAggregated[]>([]);
  const topArtists = ref<TopArtistAggregated[]>([]);
  const totalListeningSeconds = ref<number>(0);
  const overview = ref<StatsOverview>({ ...DEFAULT_OVERVIEW });
  const community = ref<StatsCommunity>({ ...DEFAULT_COMMUNITY });
  const isLoading = ref<boolean>(false);

  async function fetchStats(): Promise<void> {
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
      overview.value = data.overview ?? { ...DEFAULT_OVERVIEW };
      community.value = data.community ?? { ...DEFAULT_COMMUNITY };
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
    overview,
    community,
    isLoading,
    fetchStats
  };
});
