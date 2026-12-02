export interface TopTrackAggregated {
  trackId: string;
  title: string;
  artist: string;
  thumbnailUrl?: string;
  playCount: number;
  durationSeconds: number;
}

export interface TopArtistAggregated {
  name: string;
  playCount: number;
  totalDurationSeconds?: number;
}

export type ListeningPersona = 'explorer' | 'loyalist' | 'marathon' | 'skipper' | 'connoisseur';

export interface StatsOverview {
  totalPlays: number;
  uniqueTracks: number;
  uniqueArtists: number;
  totalSkips: number;
  loyaltyRate: number;
  peakMonth: number | null;
  persona: ListeningPersona;
}

export interface CommunityLeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  picture: string;
  totalListenSeconds: number;
  totalPlays: number;
  isCurrentUser: boolean;
}

export interface StatsCommunity {
  rank: number;
  totalUsers: number;
  topPercentile: number;
  averageListenSeconds: number;
  leaderboard: CommunityLeaderboardEntry[];
}

export interface StatsResponse {
  year?: number;
  topTracks: TopTrackAggregated[];
  topArtists: TopArtistAggregated[];
  totalListenSeconds: number;
  overview?: StatsOverview;
  community?: StatsCommunity;
}

export type WrappedSlideId =
  | 'intro'
  | 'total-time'
  | 'overview'
  | 'community'
  | 'top-artist'
  | 'top-artists'
  | 'top-track'
  | 'top-tracks'
  | 'outro';
