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
  energy?: number;
  drop?: number;
}

export interface Bar {
  time: number;
  energy: number;
  energyBefore: number;
  change: number;
  isPhrase: boolean;
}

export interface TrackStructure {
  bars: Bar[];
  phraseStart: number;
  gain: number;
  energy: number;
}

export type TransitionStyle = 'blend' | 'loop' | 'filter' | 'drop' | 'fade' | 'echo' | 'brake';

export interface MixTrack {
  bpm: number;
  key: string;
  tempo: number;
  duration: number;
  bars: Bar[];
}

export interface TransitionRequest {
  live: MixTrack;
  next: MixTrack;
  from: number;
  isNow: boolean;
  isKeyLocked: boolean;
  recentStyles: TransitionStyle[];
}

export interface TransitionPlan {
  style: TransitionStyle;
  lead: number;
  tail: number;
  isSynced: boolean;
  nextTempo: number;
  liveBpm: number;
  exit: number;
  entry: number;
}

export interface MixState {
  crossfade: number;
  outgoing: KnobValues;
  incoming: KnobValues;
  echo: number;
  riser: number;
  roll: number;
  speed: number;
}

export type AccentStyle = 'accentBuild' | 'accentSweep' | 'accentEcho';

export interface Accent {
  style: AccentStyle;
  time: number;
  lead: number;
  score: number;
}

export interface AccentRequest {
  bars: Bar[];
  bpm: number;
  from: number;
  until: number;
}

export interface AccentState {
  knobs: KnobValues;
  echo: number;
}

export interface ActiveAccent {
  deck: DeckId;
  accent: Accent;
}

export interface Waveform {
  rate: number;
  full: Uint8Array;
  high: Uint8Array;
}

export interface TrackAnalysis extends Required<TrackFeatures> {
  waveform: Waveform;
  overview: number[];
  cues: CuePoints;
  bars: Bar[];
  gain: number;
}

export interface MonoSamples {
  samples: Float32Array<ArrayBuffer>;
  sampleRate: number;
}

export interface SampleAnalysisInput extends MonoSamples {
  duration: number;
  known: TrackFeatures | null;
}

export interface AnalysisRequest {
  id: number;
  input: SampleAnalysisInput;
}

export interface AnalysisReply {
  id: number;
  analysis?: TrackAnalysis;
  error?: string;
}

export interface PendingAnalysis {
  resolve: (analysis: TrackAnalysis) => void;
  reject: (error: Error) => void;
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
  bars: Bar[];
  overview: number[];
}

export interface EngineDeck {
  buffer: AudioBuffer | null;
  source: AudioBufferSourceNode | null;
  envelope: GainNode | null;
  input: GainNode;
  keyLock: AudioParam | null;
  clock: PlayClock;
  isPlaying: boolean;
  low: BiquadFilterNode;
  mid: BiquadFilterNode;
  high: BiquadFilterNode;
  lowpass: BiquadFilterNode;
  highpass: BiquadFilterNode;
  volume: GainNode;
  fader: GainNode;
  trim: GainNode;
  echoSend: GainNode;
  echoDelay: DelayNode;
  meter: AnalyserNode;
}

export interface CrateItem {
  videoId: string;
  track: Track | null;
  features: TrackFeatures | null;
  match: MatchLevel;
}

export type CatalogGroup = 'others' | 'videos';

export type CatalogResults = Record<CatalogGroup, Track[]>;

export type SuggestionReasonId =
  'sameKey' | 'closeKey' | 'sameTempo' | 'tempo' | 'louder' | 'calmer' | 'drop';

export interface SuggestionReason {
  id: SuggestionReasonId;
  bpm?: number;
}

export interface DjSuggestion {
  item: CrateItem;
  reasons: SuggestionReason[];
}

export interface RankedSuggestion extends DjSuggestion {
  score: number;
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

export type CrateMode = 'table' | 'panel' | 'sheet';

export type ControlId =
  | `${DeckId}-${KnobId | 'volume' | 'loop' | 'play' | 'sync' | 'tempo' | 'position' | 'platter' | 'deck'}`
  | 'crossfade';

export type DjActor = 'ai' | 'user';

export type AiMoveId =
  | AccentStyle
  | 'load'
  | 'play'
  | 'start'
  | 'bassOut'
  | 'bassSwap'
  | 'filter'
  | 'loop'
  | 'riser'
  | 'echo'
  | 'brake'
  | 'swap'
  | 'tempo'
  | 'handOver';

export type UserMoveId =
  | 'knob'
  | 'volume'
  | 'crossfade'
  | 'loop'
  | 'play'
  | 'pause'
  | 'cue'
  | 'seek'
  | 'tempo'
  | 'sync'
  | 'load';

export interface MoveDetails {
  deck?: DeckId;
  title?: string;
  style?: TransitionStyle;
  knob?: KnobId;
  beats?: number;
}

export type DjMoveInput = MoveDetails &
  ({ actor: 'ai'; move: AiMoveId } | { actor: 'user'; move: UserMoveId });

export type DjMove = DjMoveInput & { id: number };

export interface HandAttributes {
  'data-hand'?: DjActor;
}

export type DjMode = 'full' | 'phone' | 'landscape';
