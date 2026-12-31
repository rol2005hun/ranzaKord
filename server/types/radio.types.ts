import type { SearchResult } from '../../app/features/search/types/search.types';

export interface RadioRequest {
  seedIds: string[];
  excludeIds: string[];
  skippedArtists: string[];
}

export interface TrackTaste {
  playCount: number;
  skipCount: number;
}

export interface RadioTaste {
  artistPlays: Map<string, number>;
  tracks: Map<string, TrackTaste>;
  skippedArtists: string[];
}

export interface ScoredTrack {
  track: SearchResult;
  artist: string;
  score: number;
}
