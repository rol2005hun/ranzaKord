import type { ListenDevice, ListenMode, ListenSource } from '../models/ListenEvent';

export interface TrackMetadata {
  title: string;
  artist: string;
  thumbnailUrl: string;
  durationSeconds: number;
}

export interface TrackStatInput extends TrackMetadata {
  trackId: string;
  listeningSeconds: number;
  skipped: boolean;
  source: ListenSource;
  mode: ListenMode;
  device: ListenDevice;
  effects: string[];
}
