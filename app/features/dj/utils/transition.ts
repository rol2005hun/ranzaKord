import { areKeysClose, getSyncTempo, shiftKey } from './matching';

import type {
  AiMoveId,
  Bar,
  KnobValues,
  MixState,
  MixTrack,
  TransitionPlan,
  TransitionRequest,
  TransitionStyle
} from '../types/dj.types';

const LEAD_BEATS: Record<TransitionStyle, number[]> = {
  blend: [32, 16],
  loop: [16, 8],
  filter: [16, 8],
  drop: [16, 8],
  fade: [16, 8],
  echo: [8, 4],
  brake: [4]
};
const TAIL_BEATS: Record<TransitionStyle, number> = {
  blend: 16,
  loop: 16,
  filter: 8,
  drop: 4,
  fade: 8,
  echo: 4,
  brake: 2
};
const LONGEST_LEAD_NOW = 16;
const LONGEST_CUT_SECONDS = 24;
const LONGEST_CUT_SHARE = 0.25;
const AUDIBLE_ENERGY = 0.1;
const SILENT_LEADS: TransitionStyle[] = ['drop', 'echo', 'brake'];
const BASS_OUT_BEATS = 2;
const BASS_IN_BEATS = 1;
const LOOP_BEATS = 8;
const MIN_EXIT_ENERGY = 0.4;
const PUNCH_ENERGY = 0.7;
const PUNCH_CHANGE = 0.2;
const BRAKE_BEATS = 3;
const BRAKE_STOP_BEATS = 2.5;
const SLOWEST_SPEED = 0.02;
const REPEAT_PENALTIES = [2, 1.2];
const EARLY_BEATS = 0.06;
const BOUNDARY_CHANGE = 0.25;
const MID_DIP = -0.25;
const NO_EFFECTS = { echo: 0, riser: 0, roll: 0, speed: 1 };
const NEUTRAL: KnobValues = { high: 0, mid: 0, low: 0, filter: 0 };

function limit(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function pickBar(bars: Bar[], getScore: (bar: Bar) => number): Bar | null {
  return bars.reduce<Bar | null>(
    (best, bar) => (!best || getScore(bar) > getScore(best) ? bar : best),
    null
  );
}

function preferBoundaries(bars: Bar[]): Bar[] {
  const boundaries = bars.filter(
    ({ isPhrase, change }) => isPhrase || Math.abs(change) >= BOUNDARY_CHANGE
  );
  return boundaries.length > 0 ? boundaries : bars;
}

function smooth(value: number): number {
  const share = limit(value);
  return share * share * (3 - 2 * share);
}

function getLongestCut(duration: number): number {
  return Math.min(LONGEST_CUT_SECONDS, duration * LONGEST_CUT_SHARE);
}

function getEntryBars({ bars, duration }: MixTrack, lead: number, heardLead: number): Bar[] {
  const latest = Math.max(lead, heardLead + getLongestCut(duration));
  const possible = bars.filter(({ time }) => time >= lead);
  const early = possible.filter(({ time }) => time <= latest);
  return early.length > 0 ? preferBoundaries(early) : possible.slice(0, 1);
}

export function findEntry(track: MixTrack, lead: number, heardLead = lead): Bar | null {
  return pickBar(
    getEntryBars(track, lead, heardLead),
    ({ time, energy, change, isPhrase }) =>
      1.2 * limit(change) + 0.6 * energy + (isPhrase ? 0.25 : 0) - (0.5 * time) / track.duration
  );
}

export function findPunch(track: MixTrack, lead: number): Bar | null {
  const possible = getEntryBars(track, lead, 0);
  const loud = possible.filter(({ energy }) => energy >= PUNCH_ENERGY);
  return pickBar(
    loud.length > 0 ? loud : possible,
    ({ time, energy, change, isPhrase }) =>
      1.5 * limit(change) + energy + (isPhrase ? 0.3 : 0) - (0.2 * time) / track.duration
  );
}

export function findExit(
  { bars, duration }: MixTrack,
  from: number,
  lead: number,
  tail: number,
  isNow: boolean
): Bar | null {
  const possible = bars.filter(({ time }) => time - lead >= from && time + tail <= duration);
  if (isNow) return possible.find(({ isPhrase }) => isPhrase) ?? possible[0] ?? null;
  const end = bars.findLast(({ energyBefore }) => energyBefore >= AUDIBLE_ENERGY)?.time ?? duration;
  const earliest = end - getLongestCut(duration);
  const late = possible.filter(({ time }) => time >= earliest && time <= end);
  return (
    pickBar(
      preferBoundaries(late.filter(({ energyBefore }) => energyBefore >= MIN_EXIT_ENERGY)),
      ({ energyBefore, change, isPhrase }) =>
        0.8 * limit(-change) + 0.5 * energyBefore + (isPhrase ? 0.3 : 0)
    ) ??
    late.at(-1) ??
    possible.find(({ time }) => time > end) ??
    null
  );
}

function rankStyles(
  { live, next, recentStyles, isKeyLocked }: TransitionRequest,
  tempo: number | null,
  beat: number
): TransitionStyle[] {
  const punch = findPunch(next, LEAD_BEATS.brake[0]! * beat);
  const hasPunch = punch !== null && punch.energy >= PUNCH_ENERGY && punch.change >= PUNCH_CHANGE;
  const scores: Array<[TransitionStyle, number]> = [
    ['fade', tempo === null ? 1.6 : 0.5],
    ['echo', tempo === null ? 0.8 : 0.4],
    ['brake', hasPunch ? 0.6 : 0.1]
  ];
  if (tempo !== null) {
    const isHarmonic = isKeyLocked
      ? areKeysClose(live.key, next.key)
      : areKeysClose(shiftKey(live.key, live.tempo), shiftKey(next.key, tempo));
    const rise = findEntry(next, LEAD_BEATS.drop[0]! * beat, 0)?.change ?? 0;
    scores.push(
      ['blend', isHarmonic ? 3 : 0.7],
      ['loop', isHarmonic ? 2.5 : 1.2],
      ['filter', isHarmonic ? 2.2 : 2],
      ['drop', 0.6 + 2 * limit(rise)]
    );
  }
  const getScore = ([style, score]: [TransitionStyle, number]): number =>
    score - (REPEAT_PENALTIES[recentStyles.indexOf(style)] ?? 0);
  return scores.sort((a, b) => getScore(b) - getScore(a)).map(([style]) => style);
}

export function planTransition(request: TransitionRequest): TransitionPlan {
  const { live, next, from, isNow } = request;
  const liveRate = 1 + live.tempo / 100;
  const liveBpm = live.bpm * liveRate;
  const beat = 60 / liveBpm;
  const tempo = getSyncTempo(next.bpm, liveBpm);

  for (const style of rankStyles(request, tempo, beat)) {
    const isSynced = !['fade', 'echo', 'brake'].includes(style);
    const nextTempo = isSynced ? (tempo ?? 0) : 0;
    const nextRate = 1 + nextTempo / 100;
    const tail = TAIL_BEATS[style];
    for (const lead of LEAD_BEATS[style]) {
      if (isNow && lead > LONGEST_LEAD_NOW) continue;
      const heardTail = style === 'loop' ? 0 : tail * beat * liveRate;
      const exit = findExit(live, from, lead * beat * liveRate, heardTail, isNow);
      const nextLead = lead * beat * nextRate;
      const entry =
        style === 'echo' || style === 'brake'
          ? findPunch(next, nextLead)
          : findEntry(next, nextLead, SILENT_LEADS.includes(style) ? 0 : nextLead);
      if (!exit || !entry) continue;
      if (style === 'loop' && exit.energyBefore < MIN_EXIT_ENERGY) continue;
      return {
        style,
        lead,
        tail,
        isSynced,
        nextTempo,
        liveBpm,
        exit: exit.time,
        entry: entry.time
      };
    }
  }
  return {
    style: 'echo',
    lead: 0,
    tail: TAIL_BEATS.echo,
    isSynced: false,
    nextTempo: 0,
    liveBpm,
    exit: isNow ? from : Math.max(from, live.duration - beat * liveRate),
    entry: findPunch(next, 0)?.time ?? 0
  };
}

function getRoll(beat: number): number {
  if (beat < -8 || beat >= 0) return 0;
  if (beat < -4) return 1;
  return beat < -2 ? 0.5 : 0.25;
}

export function getMixMoves(previous: MixState | null, state: MixState): AiMoveId[] {
  const before = previous ?? { crossfade: 0, outgoing: NEUTRAL, incoming: NEUTRAL, ...NO_EFFECTS };
  const moves: Array<[AiMoveId, boolean]> = [
    ['start', previous === null],
    ['bassOut', state.incoming.low === -1 && before.incoming.low !== -1],
    ['filter', state.outgoing.filter > 0 && before.outgoing.filter === 0],
    ['loop', state.roll > 0 && state.roll !== before.roll],
    ['riser', state.riser > 0 && before.riser === 0],
    ['echo', state.echo > 0 && before.echo === 0],
    ['brake', state.speed < 1 && before.speed === 1],
    ['bassSwap', state.outgoing.low === -1 && state.incoming.low === 0 && before.incoming.low < 0],
    ['swap', state.crossfade === 1 && before.crossfade < 0.5]
  ];
  return moves.filter(([, hasHappened]) => hasHappened).map(([move]) => move);
}

export function getMixState({ style, lead, tail }: TransitionPlan, beat: number): MixState {
  const before = smooth((beat + lead) / (lead || 1));
  const after = smooth(beat / tail);
  const bassOut = -smooth((beat + BASS_OUT_BEATS) / BASS_OUT_BEATS);
  const bassIn = smooth((beat + BASS_IN_BEATS) / BASS_IN_BEATS) - 1;
  const isSwapped = beat >= -EARLY_BEATS;
  const midDip = isSwapped ? MID_DIP * (1 + 1.4 * after) : MID_DIP * before;
  const state: MixState = {
    crossfade: isSwapped ? 1 : 0,
    outgoing: { ...NEUTRAL },
    incoming: { ...NEUTRAL },
    echo: 0,
    riser: 0,
    roll: 0,
    speed: 1
  };

  switch (style) {
    case 'blend':
      state.crossfade = isSwapped ? 0.5 + 0.5 * after : 0.5 * before;
      state.incoming.low = isSwapped ? 0 : bassIn;
      state.incoming.mid = isSwapped ? 0 : -0.4 * (1 - before);
      state.incoming.high = isSwapped ? 0 : -0.5 * (1 - before);
      state.outgoing.low = isSwapped ? -1 : bassOut;
      state.outgoing.mid = midDip;
      state.outgoing.high = -0.6 * after;
      break;
    case 'loop':
      state.crossfade = isSwapped ? 0.5 + 0.5 * limit(2 * after - 1) : 0.5 * before;
      state.incoming.low = isSwapped ? 0 : bassIn;
      state.incoming.mid = isSwapped ? 0 : -0.4 * (1 - before);
      state.outgoing.low = isSwapped ? -1 : bassOut;
      state.outgoing.mid = midDip;
      state.outgoing.filter = 0.6 * after;
      state.roll = beat >= -LOOP_BEATS && beat < tail ? LOOP_BEATS : 0;
      break;
    case 'filter':
      state.crossfade = isSwapped ? 0.5 + 0.5 * after : 0.5 * before;
      state.incoming.low = isSwapped ? 0 : bassIn;
      state.incoming.filter = isSwapped ? 0 : 0.8 * (1 - before);
      state.outgoing.low = isSwapped ? -1 : bassOut;
      state.outgoing.mid = midDip;
      state.outgoing.filter = 0.7 * after;
      break;
    case 'fade':
      state.crossfade = isSwapped ? 0.5 + 0.5 * after : 0.5 * before;
      state.incoming.low = isSwapped ? 0 : bassIn;
      state.incoming.high = isSwapped ? 0 : -0.5 * (1 - before);
      state.outgoing.low = isSwapped ? -1 : bassOut;
      state.outgoing.mid = -0.5 * after;
      state.outgoing.high = -0.6 * before;
      state.outgoing.filter = 0.35 * before + 0.3 * after;
      state.echo = beat >= -2 && beat < tail ? 0.3 * (1 - after) : 0;
      break;
    case 'drop':
      state.crossfade = isSwapped ? 1 : 0.3 * before;
      state.incoming.low = isSwapped ? 0 : -1;
      state.incoming.filter = isSwapped ? 0 : 0.5;
      state.outgoing.filter = 0.75 * before;
      state.outgoing.low = isSwapped ? 0 : -before;
      state.riser = isSwapped ? 0 : limit((beat + 8) / 8);
      state.roll = getRoll(beat);
      state.echo = beat >= -1 && !isSwapped ? 0.6 : 0;
      break;
    case 'echo':
      state.outgoing.filter = 0.5 * before;
      state.echo = isSwapped ? 0 : smooth((beat + 4) / 3);
      break;
    case 'brake':
      state.speed = Math.max(
        SLOWEST_SPEED,
        (1 - limit((beat + BRAKE_BEATS) / BRAKE_STOP_BEATS)) ** 1.3
      );
      state.echo = beat >= -BRAKE_BEATS && !isSwapped ? 0.5 : 0;
      break;
  }
  return state;
}
