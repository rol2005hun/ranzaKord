import { getClockPosition } from './playClock';

import type { DeckId, EngineDeck, KnobId, Loop } from '../types/dj.types';
import type { OutputAudioContext } from '@/features/player/types/player.types';

export const START_DELAY = 0.03;

const SAMPLE_RATE = 44_100;
const SMOOTHING = 0.015;
const FADE_SECONDS = 0.008;
const CUT_DB = 30;
const BOOST_DB = 6;
const OPEN_LOWPASS = 20_000;
const OPEN_HIGHPASS = 20;

let context: AudioContext | null = null;
let master: GainNode | null = null;
let decks: Record<DeckId, EngineDeck> | null = null;
let onDeckEnded: (id: DeckId) => void = () => {};
const meterSamples = new Float32Array(512);

function createDeck(audio: AudioContext, output: AudioNode): EngineDeck {
  const createFilter = (type: BiquadFilterType, frequency: number, q = 0.7) => {
    const filter = audio.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    return filter;
  };
  const deck: EngineDeck = {
    buffer: null,
    source: null,
    envelope: null,
    clock: { startedAt: 0, offset: 0, rate: 1, loop: null },
    isPlaying: false,
    low: createFilter('lowshelf', 220),
    mid: createFilter('peaking', 1000, 0.6),
    high: createFilter('highshelf', 4000),
    lowpass: createFilter('lowpass', OPEN_LOWPASS),
    highpass: createFilter('highpass', OPEN_HIGHPASS),
    volume: audio.createGain(),
    fader: audio.createGain(),
    meter: audio.createAnalyser()
  };
  deck.meter.fftSize = meterSamples.length;
  deck.low
    .connect(deck.mid)
    .connect(deck.high)
    .connect(deck.lowpass)
    .connect(deck.highpass)
    .connect(deck.volume)
    .connect(deck.fader)
    .connect(output);
  deck.fader.connect(deck.meter);
  return deck;
}

function getEngine(): {
  audio: AudioContext;
  output: GainNode;
  deck: Record<DeckId, EngineDeck>;
} {
  if (!context || !master || !decks) {
    context = new AudioContext({ latencyHint: 'interactive', sampleRate: SAMPLE_RATE });
    master = context.createGain();
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.1;
    master.connect(limiter).connect(context.destination);
    decks = { a: createDeck(context, master), b: createDeck(context, master) };
  }
  return { audio: context, output: master, deck: decks };
}

function glide(parameter: AudioParam, value: number): void {
  const now = context?.currentTime ?? 0;
  parameter.cancelScheduledValues(now);
  parameter.setTargetAtTime(value, now, SMOOTHING);
}

function stopSource(deck: EngineDeck, when: number): void {
  const { source, envelope } = deck;
  if (!source || !envelope) return;
  source.onended = () => envelope.disconnect();
  envelope.gain.setValueAtTime(1, when);
  envelope.gain.linearRampToValueAtTime(0, when + FADE_SECONDS);
  source.stop(when + FADE_SECONDS);
  deck.source = null;
  deck.envelope = null;
}

function startSource(id: DeckId, offset: number): void {
  const { audio, deck: all } = getEngine();
  const deck = all[id];
  if (!deck.buffer) return;
  const when = audio.currentTime + START_DELAY;
  stopSource(deck, when);
  const source = audio.createBufferSource();
  const envelope = audio.createGain();
  source.buffer = deck.buffer;
  source.playbackRate.value = deck.clock.rate;
  if (deck.clock.loop) {
    source.loop = true;
    source.loopStart = deck.clock.loop.start;
    source.loopEnd = deck.clock.loop.end;
  }
  envelope.gain.setValueAtTime(0, when);
  envelope.gain.linearRampToValueAtTime(1, when + FADE_SECONDS);
  source.connect(envelope).connect(deck.low);
  source.onended = () => {
    envelope.disconnect();
    deck.source = null;
    deck.envelope = null;
    deck.isPlaying = false;
    deck.clock.offset = 0;
    onDeckEnded(id);
  };
  source.start(when, offset);
  deck.source = source;
  deck.envelope = envelope;
  deck.isPlaying = true;
  deck.clock.startedAt = when;
  deck.clock.offset = offset;
}

function rebase(deck: EngineDeck, now: number): void {
  if (!deck.isPlaying || now < deck.clock.startedAt) return;
  deck.clock.offset = getClockPosition(deck.clock, now, true);
  deck.clock.startedAt = now;
}

export function setDeckEndedListener(listener: (id: DeckId) => void): void {
  onDeckEnded = listener;
}

export function resumeEngine(): void {
  const { audio } = getEngine();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
}

export function suspendEngine(): void {
  setTimeout(() => {
    if (!context || !decks || decks.a.isPlaying || decks.b.isPlaying) return;
    context.suspend().catch(() => {});
  }, 100);
}

export async function setEngineOutput(deviceId: string): Promise<void> {
  const audio = getEngine().audio as OutputAudioContext;
  if (!audio.setSinkId || (audio.sinkId ?? '') === deviceId) return;
  await audio.setSinkId(deviceId);
}

export function decodeAudio(data: ArrayBuffer): Promise<AudioBuffer> {
  return getEngine().audio.decodeAudioData(data);
}

export function getDeckPosition(id: DeckId, ahead = 0): number {
  if (!context || !decks) return 0;
  const { clock, isPlaying, buffer } = decks[id];
  const position = getClockPosition(clock, context.currentTime + ahead, isPlaying);
  return Math.min(position, buffer?.duration ?? 0);
}

export function getDeckLevel(id: DeckId): number {
  const deck = decks?.[id];
  if (!deck?.isPlaying) return 0;
  deck.meter.getFloatTimeDomainData(meterSamples);
  let peak = 0;
  for (const sample of meterSamples) peak = Math.max(peak, Math.abs(sample));
  return Math.min(1, peak);
}

export function stopDeck(id: DeckId): void {
  if (!context || !decks) return;
  const deck = decks[id];
  if (!deck.isPlaying) return;
  deck.clock.offset = getDeckPosition(id);
  deck.isPlaying = false;
  stopSource(deck, context.currentTime);
}

export function setDeckBuffer(id: DeckId, buffer: AudioBuffer | null): void {
  if (!buffer && !decks) return;
  stopDeck(id);
  const deck = getEngine().deck[id];
  deck.buffer = buffer;
  deck.clock = { startedAt: 0, offset: 0, rate: 1, loop: null };
}

export function playDeck(id: DeckId, offset: number): void {
  resumeEngine();
  startSource(id, offset);
}

export function seekDeck(id: DeckId, offset: number): void {
  const deck = getEngine().deck[id];
  if (deck.isPlaying) startSource(id, offset);
  else deck.clock.offset = offset;
}

export function setDeckRate(id: DeckId, rate: number): void {
  const { audio, deck: all } = getEngine();
  const deck = all[id];
  const now = audio.currentTime;
  rebase(deck, now);
  deck.clock.rate = rate;
  deck.source?.playbackRate.setValueAtTime(rate, now);
}

export function setDeckLoop(id: DeckId, loop: Loop | null): void {
  const { audio, deck: all } = getEngine();
  const deck = all[id];
  rebase(deck, audio.currentTime);
  deck.clock.loop = loop;
  if (!deck.source) return;
  if (loop) {
    deck.source.loopStart = loop.start;
    deck.source.loopEnd = loop.end;
  }
  deck.source.loop = loop !== null;
}

export function setDeckVolume(id: DeckId, volume: number): void {
  glide(getEngine().deck[id].volume.gain, volume ** 2);
}

export function setDeckKnob(id: DeckId, knob: KnobId, value: number): void {
  const deck = getEngine().deck[id];
  if (knob === 'filter') {
    glide(deck.lowpass.frequency, value < 0 ? OPEN_LOWPASS * 0.01 ** -value : OPEN_LOWPASS);
    glide(deck.highpass.frequency, value > 0 ? OPEN_HIGHPASS * 250 ** value : OPEN_HIGHPASS);
    return;
  }
  glide(deck[knob].gain, value * (value < 0 ? CUT_DB : BOOST_DB));
}

export function setCrossfade(position: number): void {
  const { deck } = getEngine();
  glide(deck.a.fader.gain, Math.cos((position * Math.PI) / 2));
  glide(deck.b.fader.gain, Math.sin((position * Math.PI) / 2));
}

export function setMasterVolume(volume: number): void {
  glide(getEngine().output.gain, volume ** 3);
}
