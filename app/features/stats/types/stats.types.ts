import type { Ref } from 'vue';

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

export type TimeOfDayPersona = 'nightOwl' | 'morningBird' | 'afternoonGroover' | 'eveningChiller';

export type SeasonKey = 'winter' | 'spring' | 'summer' | 'autumn';

export interface SeasonHighlight {
  season: SeasonKey;
  topArtist: string | null;
  plays: number;
  listenSeconds: number;
}

export interface ListeningRhythm {
  longestStreakDays: number;
  activeDaysCount: number;
  peakHour: number | null;
  timeOfDayPersona: TimeOfDayPersona | null;
  peakDayOfWeek: number | null;
  hourlyListenSeconds?: number[];
  monthlyListenSeconds?: number[];
  trackedSince?: string | null;
}

export interface BingeRecord {
  trackId: string;
  title: string;
  artist: string;
  count: number;
  dateKey: string;
}

export interface ListeningStyleSummary {
  topSource: string | null;
  topMode: string | null;
  topDevice: string | null;
  musicVideoMinutes: number;
  lyricsMinutes: number;
  effectsMinutes: number;
}

export interface MusicTwinMatch {
  userId: string;
  name: string;
  picture: string;
  matchPercent: number;
  sharedArtists: string[];
  isPrivate: boolean;
}

export interface StatsOverview {
  totalPlays: number;
  uniqueTracks: number;
  uniqueArtists: number;
  totalSkips: number;
  loyaltyRate: number;
  peakMonth: number | null;
  persona: ListeningPersona;
  rhythm?: ListeningRhythm;
  seasons?: SeasonHighlight[];
  bingeRecord?: BingeRecord | null;
  listeningStyle?: ListeningStyleSummary;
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
  neighbors?: CommunityLeaderboardEntry[];
  topArtistPercentile?: number | null;
  musicTwin?: MusicTwinMatch | null;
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
  | 'rhythm'
  | 'overview'
  | 'community'
  | 'twin'
  | 'top-artist'
  | 'top-artists'
  | 'top-track'
  | 'top-tracks'
  | 'outro';

export type ArtistImageMap = Partial<Record<string, string>>;

export interface UseArtistImages {
  images: Ref<ArtistImageMap>;
  load: (names: string[]) => Promise<void>;
}

export type WrappedSlideAlign = 'center' | 'between' | 'end';

export type WrappedTitleSize = 'md' | 'lg' | 'xl';

export interface WrappedBar {
  key: number;
  heightPercent: number;
  isHighlighted: boolean;
  label?: string;
}

export interface WrappedListItem {
  key: string;
  title: string;
  artist?: string;
  to?: string;
  isPlaying?: boolean;
  imageUrl?: string;
  isPending?: boolean;
  value: string;
}

export interface WrappedCardColumn {
  heading: string;
  items: string[];
}

export interface WrappedCardContent {
  title: string;
  total: string;
  imageUrls: string[];
  columns: WrappedCardColumn[];
}

export interface UseWrappedFormat {
  formatNumber: (value: number) => string;
  formatListenTime: (seconds: number) => string;
  formatDate: (date: Date, options: Intl.DateTimeFormatOptions) => string;
}
