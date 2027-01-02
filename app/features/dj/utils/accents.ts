import type { Accent, AccentRequest, AccentState, AccentStyle, Bar } from '../types/dj.types';

const LEAD_BEATS: Record<AccentStyle, number> = {
  accentBuild: 8,
  accentSweep: 8,
  accentEcho: 4
};
const MAX_ACCENTS = 3;
const MIN_GAP_SECONDS = 25;
const STRONG_CHANGE = 0.25;
const STEADY_CHANGE = 0.1;
const LOUD_ENERGY = 0.6;
const REPEAT_PENALTY = 0.5;

function smooth(value: number): number {
  const share = Math.max(0, Math.min(1, value));
  return share * share * (3 - 2 * share);
}

function toAccent({ time, energy, energyBefore, change, isPhrase }: Bar): Accent | null {
  const create = (style: AccentStyle, score: number): Accent => ({
    style,
    time,
    lead: LEAD_BEATS[style],
    score
  });
  if (change >= STRONG_CHANGE && energy >= LOUD_ENERGY) return create('accentBuild', 2 + change);
  if (change <= -STRONG_CHANGE && energyBefore >= LOUD_ENERGY) {
    return create('accentEcho', 1.2 - change);
  }
  const isSteady = Math.abs(change) <= STEADY_CHANGE && energy >= LOUD_ENERGY;
  return isPhrase && isSteady ? create('accentSweep', 0.6) : null;
}

export function planAccents({ bars, bpm, from, until }: AccentRequest): Accent[] {
  const beat = 60 / bpm;
  const possible = bars
    .map(toAccent)
    .filter((accent): accent is Accent => accent !== null)
    .filter(({ time, lead }) => time - lead * beat >= from && time <= until);
  const chosen: Accent[] = [];
  while (chosen.length < MAX_ACCENTS) {
    const getScore = ({ style, score }: Accent): number =>
      score - REPEAT_PENALTY * chosen.filter((accent) => accent.style === style).length;
    const [best] = possible
      .filter(({ time }) => chosen.every((other) => Math.abs(other.time - time) >= MIN_GAP_SECONDS))
      .sort((a, b) => getScore(b) - getScore(a));
    if (!best) break;
    chosen.push(best);
  }
  return chosen.sort((a, b) => a.time - b.time);
}

export function getAccentState({ style, lead }: Accent, beat: number): AccentState {
  const rise = smooth((beat + lead) / lead);
  const state: AccentState = { knobs: { high: 0, mid: 0, low: 0, filter: 0 }, echo: 0 };
  switch (style) {
    case 'accentBuild':
      state.knobs.filter = 0.4 * rise;
      state.knobs.low = -smooth((beat + 4) / 3);
      state.echo = beat >= -1 ? 0.35 : 0;
      break;
    case 'accentSweep':
      state.knobs.filter = 0.45 * rise;
      break;
    case 'accentEcho':
      state.echo = 0.5 * rise;
      break;
  }
  return state;
}
