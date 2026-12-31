export interface ListenTotals {
  userId: string;
  trackId: string;
  playCount: number;
  totalListening: number;
  skipCount: number;
}

export interface YearTrackStat extends ListenTotals {
  lastPlayedAt?: Date;
  createdAt?: Date;
  title: string;
  artist: string;
  thumbnailUrl?: string;
  durationSeconds: number;
}
