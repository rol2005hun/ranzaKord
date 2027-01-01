import type { Track } from '@/features/player/types/player.types';

export type DeckId = 'a' | 'b';

export type KnobId = 'high' | 'mid' | 'low' | 'filter';

export type CueId = 'start' | 'peak' | 'calm' | 'end';

export type DeckStatus = 'empty' | 'loading' | 'ready' | 'error';

export type MatchLevel = 'unknown' | 'none' | 'tempo' | 'key' | 'perfect';

export type KnobValues = Record<KnobId, number>;

export type CuePoints = Record<CueId, number>;

export interface BeatGrid {
  bpm: number;
  firstBeat: number;
}

export interface Onsets {
  all: Float32Array;
  low: Float32Array;
}

export interface TrackFeatures extends BeatGrid {
  key: string;
}

export interface Waveform {
  rate: number;
  full: Uint8Array;
  high: Uint8Array;
}

export interface TrackAnalysis extends TrackFeatures {
  waveform: Waveform;
  overview: number[];
  cues: CuePoints;
}

export interface Loop {
  start: number;
  end: number;
}

export interface PlayClock {
  startedAt: number;
  offset: number;
  rate: number;
  loop: Loop | null;
}

export interface DeckState {
  track: Track | null;
  status: DeckStatus;
  progress: number;
  isPlaying: boolean;
  isSynced: boolean;
  tempo: number;
  volume: number;
  knobs: KnobValues;
  loopBeats: number;
  position: number;
  duration: number;
  features: TrackFeatures | null;
  cues: CuePoints | null;
  overview: number[];
}

export interface EngineDeck {
  buffer: AudioBuffer | null;
  source: AudioBufferSourceNode | null;
  envelope: GainNode | null;
  clock: PlayClock;
  isPlaying: boolean;
  low: BiquadFilterNode;
  mid: BiquadFilterNode;
  high: BiquadFilterNode;
  lowpass: BiquadFilterNode;
  highpass: BiquadFilterNode;
  volume: GainNode;
  fader: GainNode;
  meter: AnalyserNode;
}

export interface CrateItem {
  track: Track;
  features: TrackFeatures | null;
  match: MatchLevel;
}

export interface CrateSource {
  value: string;
  label: string;
}

export interface DeckColors {
  accent: string;
  onAccent: string;
  fill: string;
}

export interface WaveColors {
  wave: string;
  detail: string;
  grid: string;
}

export type DjMode = 'full' | 'phone' | 'landscape';
