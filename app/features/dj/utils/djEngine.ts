import keyLockUrl from '../worklets/keyLock.worklet?worker&url';
import { PITCH_DELAY } from './pitchShifter';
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
const ECHO_BEATS = 0.75;
const ECHO_FEEDBACK = 0.55;
const ECHO_LEVEL = 0.7;
const ECHO_HIGHPASS = 350;
const MAX_ECHO_SECONDS = 2;
const RISER_LEVEL = 0.1;

let context: AudioContext | null = null;
let master: GainNode | null = null;
let decks: Record<DeckId, EngineDeck> | null = null;
let keyLockLoad: Promise<void> | null = null;
let soundDelay = 0;
let riser: { filter: BiquadFilterNode; gain: GainNode } | null = null;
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
    input: audio.createGain(),
    keyLock: null,
    low: createFilter('lowshelf', 220),
    mid: createFilter('peaking', 1000, 0.6),
    high: createFilter('highshelf', 4000),
    lowpass: createFilter('lowpass', OPEN_LOWPASS),
    highpass: createFilter('highpass', OPEN_HIGHPASS),
    volume: audio.createGain(),
    fader: audio.createGain(),
    trim: audio.createGain(),
    echoSend: audio.createGain(),
    echoDelay: audio.createDelay(MAX_ECHO_SECONDS),
    meter: audio.createAnalyser()
  };
  deck.meter.fftSize = meterSamples.length;
  deck.input
    .connect(deck.trim)
    .connect(deck.low)
    .connect(deck.mid)
    .connect(deck.high)
    .connect(deck.lowpass)
    .connect(deck.highpass)
    .connect(deck.volume)
    .connect(deck.fader)
    .connect(output);
  deck.fader.connect(deck.meter);
  const echoFilter = createFilter('highpass', ECHO_HIGHPASS);
  const echoFeedback = audio.createGain();
  const echoOutput = audio.createGain();
  deck.echoSend.gain.value = 0;
  echoFeedback.gain.value = ECHO_FEEDBACK;
  echoOutput.gain.value = ECHO_LEVEL;
  deck.volume.connect(deck.echoSend).connect(deck.echoDelay).connect(echoFilter);
  echoFilter.connect(echoFeedback).connect(deck.echoDelay);
  echoFilter.connect(echoOutput).connect(output);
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

async function addKeyLock(): Promise<void> {
  const { audio, deck: all } = getEngine();
  if (!audio.audioWorklet) return;
  try {
    await audio.audioWorklet.addModule(keyLockUrl);
    const nodes = {
      a: new AudioWorkletNode(audio, 'key-lock', { outputChannelCount: [2] }),
      b: new AudioWorkletNode(audio, 'key-lock', { outputChannelCount: [2] })
    };
    for (const id of ['a', 'b'] as const) {
      const deck = all[id];
      deck.input.disconnect();
      deck.input.connect(nodes[id]).connect(deck.trim);
      deck.keyLock = nodes[id].parameters.get('ratio') ?? null;
    }
    soundDelay = PITCH_DELAY / audio.sampleRate;
  } catch (error) {
    console.warn('[DJ] Key lock is not available', { error });
  }
}

function glide(parameter: AudioParam, value: number): void {
  const when = (context?.currentTime ?? 0) + soundDelay;
  parameter.cancelScheduledValues(when);
  parameter.setTargetAtTime(value, when, SMOOTHING);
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
  source.connect(envelope).connect(deck.input);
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

export async function decodeAudio(data: ArrayBuffer): Promise<AudioBuffer> {
  keyLockLoad ??= addKeyLock();
  await keyLockLoad;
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

export function setDeckBuffer(id: DeckId, buffer: AudioBuffer | null, gain = 1): void {
  if (!buffer && !decks) return;
  stopDeck(id);
  const deck = getEngine().deck[id];
  deck.buffer = buffer;
  deck.trim.gain.value = gain;
  deck.keyLock?.setValueAtTime(1, context?.currentTime ?? 0);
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

export function setDeckRate(id: DeckId, rate: number, pitch = 1): void {
  const { audio, deck: all } = getEngine();
  const deck = all[id];
  const now = audio.currentTime;
  rebase(deck, now);
  deck.clock.rate = rate;
  deck.source?.playbackRate.setValueAtTime(rate, now);
  deck.keyLock?.setValueAtTime(pitch, now);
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

export function setDeckEcho(id: DeckId, amount: number, beatSeconds: number): void {
  const deck = getEngine().deck[id];
  if (amount > 0) {
    deck.echoDelay.delayTime.value = Math.min(MAX_ECHO_SECONDS, beatSeconds * ECHO_BEATS);
  }
  glide(deck.echoSend.gain, amount);
}

function createRiser(audio: AudioContext, output: AudioNode): NonNullable<typeof riser> {
  const noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const samples = noise.getChannelData(0);
  for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = noise;
  source.loop = true;
  filter.type = 'bandpass';
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(output);
  source.start();
  return { filter, gain };
}

export function setRiser(level: number): void {
  if (!riser && level === 0) return;
  const { audio, output } = getEngine();
  riser ??= createRiser(audio, output);
  glide(riser.filter.frequency, 500 * 16 ** level);
  glide(riser.gain.gain, level ** 2 * RISER_LEVEL);
}

export function setMasterVolume(volume: number): void {
  glide(getEngine().output.gain, volume ** 3);
}
