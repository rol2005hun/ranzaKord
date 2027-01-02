import { areKeysClose, getBeatFactor, getSyncTempo, shiftKey } from './matching';

import type {
  CrateItem,
  DjSuggestion,
  RankedSuggestion,
  SuggestionReason,
  TrackFeatures
} from '../types/dj.types';

const MAX_SUGGESTIONS = 3;
const MAX_FITTING = 5;
const MAX_REASONS = 2;
const SAME_BPM = 0.5;
const CLEAR_ENERGY_CHANGE = 0.1;
const BEST_ENERGY_RISE = 0.08;
const BIG_DROP = 0.6;
const UNKNOWN_ENERGY = 0.5;

function suggest(
  item: CrateItem,
  features: TrackFeatures,
  live: TrackFeatures,
  liveTempo: number,
  isKeyLocked: boolean
): RankedSuggestion | null {
  const liveBpm = live.bpm * (1 + liveTempo / 100);
  const tempo = getSyncTempo(features.bpm, liveBpm);
  if (tempo === null) return null;

  const reasons: SuggestionReason[] = [];
  const liveKey = isKeyLocked ? live.key : shiftKey(live.key, liveTempo);
  const key = isKeyLocked ? features.key : shiftKey(features.key, tempo);
  const isKeyClose = areKeysClose(liveKey, key);
  const isKeySame = isKeyClose && liveKey === key;
  if (isKeyClose) reasons.push({ id: isKeySame ? 'sameKey' : 'closeKey' });

  const energyChange =
    (features.energy ?? UNKNOWN_ENERGY) - (live.energy ?? features.energy ?? UNKNOWN_ENERGY);
  const drop = features.drop ?? 0;
  if (drop >= BIG_DROP) reasons.push({ id: 'drop' });
  else if (energyChange >= CLEAR_ENERGY_CHANGE) reasons.push({ id: 'louder' });
  else if (energyChange <= -CLEAR_ENERGY_CHANGE) reasons.push({ id: 'calmer' });

  const bpm = features.bpm / getBeatFactor(features.bpm, liveBpm) - liveBpm;
  reasons.push(Math.abs(bpm) < SAME_BPM ? { id: 'sameTempo' } : { id: 'tempo', bpm });

  const score =
    (isKeySame ? 2 : isKeyClose ? 1.7 : 0) +
    0.5 * drop -
    Math.abs(tempo) / 8 -
    2 * Math.abs(energyChange - BEST_ENERGY_RISE);
  return { item, reasons: reasons.slice(0, MAX_REASONS), score };
}

function rankByFit(
  items: CrateItem[],
  live: TrackFeatures,
  liveTempo: number,
  isKeyLocked: boolean
): RankedSuggestion[] {
  return items
    .flatMap(
      (item) => (item.features && suggest(item, item.features, live, liveTempo, isKeyLocked)) ?? []
    )
    .sort((first, second) => second.score - first.score);
}

export function getFittingItems(
  items: CrateItem[],
  live: TrackFeatures | null,
  liveTempo: number,
  isKeyLocked = false
): CrateItem[] {
  if (!live) return [];
  const ranked = rankByFit(items, live, liveTempo, isKeyLocked).map(({ item }) => item);
  const harmonic = ranked.filter(({ match }) => match === 'perfect');
  return (harmonic.length > 0 ? harmonic : ranked).slice(0, MAX_FITTING);
}

export function getSuggestions(
  items: CrateItem[],
  live: TrackFeatures | null,
  liveTempo: number,
  usedIds: string[],
  isKeyLocked = false
): DjSuggestion[] {
  if (!live) return [];
  const used = new Set(usedIds);
  const unused = items.filter(({ videoId }) => !used.has(videoId));
  return rankByFit(unused, live, liveTempo, isKeyLocked)
    .slice(0, MAX_SUGGESTIONS)
    .map(({ item, reasons }) => ({ item, reasons }));
}
