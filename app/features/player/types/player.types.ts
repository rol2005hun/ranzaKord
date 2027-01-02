export interface TrackArtist {
  name: string;
  id?: string;
}

export interface Track {
  videoId: string;
  queueId?: string;
  title: string;
  artist: string;
  artists?: TrackArtist[];
  artistId?: string;
  thumbnailUrl: string;
  durationSeconds: number;
  isRadio?: boolean;
  isSong?: boolean;
}

export type LinkableSong = Pick<Track, 'title' | 'artist' | 'artists' | 'artistId'>;

export interface PlayerState {
  currentTrack: Track | null;
  isPlaying: boolean;
  volume: number;
  currentTimeSeconds: number;
  durationSeconds: number;
  isLoading: boolean;
  error: string | null;
}

export interface StreamResponse {
  url: string;
  mimeType: string;
  durationMs: number;
}

export type ListenSourceType = 'playlist' | 'radio' | 'search' | 'album' | 'artist' | 'direct';

export type ListenModeType = 'normal' | 'minimalist' | 'musicvideo' | 'karaoke' | 'lyrics';

export type ListenDeviceType = 'desktop' | 'mobile' | 'web';

export interface RadioFeedback {
  finishedIds: string[];
  skippedArtists: string[];
}

export interface TrackStatPayload {
  trackId: string;
  title: string;
  artist: string;
  thumbnailUrl: string;
  durationSeconds: number;
  listeningSeconds: number;
  skipped: boolean;
  source?: ListenSourceType;
  mode?: ListenModeType;
  device?: ListenDeviceType;
  effects?: string[];
}

export type CrossfadeType = 'linear' | 'dj';

export type SleepTimerMode = 'off' | 'timer' | 'end-of-track';

export interface PlaybackContext {
  type: 'playlist' | 'album' | 'artist' | 'radio' | 'none';
  sourceId?: string;
  name?: string;
  currentOffset: number;
  totalItems?: number;
}

export interface MusicVideoQueryResult {
  videoId: string;
}

export interface MusicVideoSearchResponse {
  results: MusicVideoQueryResult[];
}

export interface MusicVideoTrackInput {
  videoId?: string;
  title: string;
  artist?: string;
  artists?: TrackArtist[] | null;
}

export type SkipSegment = [number, number];

export interface SponsorBlockApiResponse {
  segments: SkipSegment[];
}

export interface StreamTicketResponse {
  ticket: string;
  expiresInMs: number;
}

export interface StoredStreamTicket {
  owner: string;
  value: string;
  refreshAt: number;
}

export interface StoredQueue {
  queue: Track[];
  unshuffledQueue: Track[];
}

export interface PlayerRemote {
  toggle: () => void;
  resume: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
  next: () => void;
  onTrackEnded: () => void;
  onInterrupted: () => void;
  load: (tracks: Track[], startIndex: number) => void;
  add: (track: Track) => void;
  leave: () => void;
  getNextTrack: () => Track | null;
  canControl: () => boolean;
  needsUser: () => boolean;
}

export interface PlaybackSurfaceState {
  track: Track | null;
  isPlaying: boolean;
  isLoading: boolean;
  position: number;
  duration: number;
  speed: number;
  label: string;
}

export interface PlaybackSurface {
  getState: () => PlaybackSurfaceState;
  toggle: () => void;
  next: () => void;
  prev: () => void;
}

export interface LocalPlayerControls {
  playTrack: (track: Track, startTime: number, isShown: boolean) => Promise<void>;
  pause: () => void;
  resume: () => void;
  seek: (seconds: number) => void;
  setRateCorrection: (rate: number) => void;
}

export type LocalStreamKind = 'audio' | 'video';

export interface AudioOutput {
  id: string;
  name: string;
}

export interface OutputAudioContext extends AudioContext {
  sinkId?: string;
  setSinkId?: (deviceId: string) => Promise<void>;
}
