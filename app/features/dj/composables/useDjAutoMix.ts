import { getAccentState, planAccents } from '../utils/accents';
import { getDeckPosition, setDeckEcho, START_DELAY } from '../utils/djEngine';
import { getMixMoves, getMixState, planTransition } from '../utils/transition';
import { getOtherDeck } from './useDj';

import type {
  Accent,
  ActiveAccent,
  AiMoveId,
  ControlId,
  DeckId,
  DeckState,
  KnobId,
  KnobValues,
  MixState,
  MixTrack,
  MoveDetails,
  TransitionPlan,
  TransitionStyle
} from '../types/dj.types';

const TICK_MS = 25;
const LOOKAHEAD_SECONDS = 0.015;
const MAX_FAILURES = 3;
const MISSED_SECONDS = 0.5;
const ROLL_BEATS = 8;
const TEMPO_STEP = 0.25;
const TEMPO_STEP_MS = 1000;
const USER_IDLE_MS = 8000;
const CROSSFADE_STEP = 0.01;
const CROSSFADE_DONE = 0.95;
const LONGEST_WAIT_BEATS = 32;
const REPLACE_SECONDS = 30;
const ACCENTS_UNTIL_SHARE = 0.9;
const KNOBS: KnobId[] = ['high', 'mid', 'low', 'filter'];
const NEUTRAL_KNOBS: KnobValues = { high: 0, mid: 0, low: 0, filter: 0 };
const NO_EFFECTS = { echo: 0, riser: 0, speed: 1 };

const isMixing = ref(false);
const plan = shallowRef<TransitionPlan | null>(null);
let timer: ReturnType<typeof setInterval> | null = null;
let target: DeckId = 'b';
let mixedTrackId = '';
let plannedFor = '';
let recentStyles: TransitionStyle[] = [];
let easedTempo: number | null = null;
let easedAt = 0;
let previousState: MixState | null = null;
let isLoadingNext = false;
let isMixRequested = false;
let failedIds: string[] = [];
let ownPickId = '';
let accents: Accent[] = [];
let accentsFor = '';
let activeAccent: ActiveAccent | null = null;

function toMixTrack({ features, tempo, duration, bars }: DeckState): MixTrack {
  return { bpm: features?.bpm ?? 120, key: features?.key ?? '', tempo, duration, bars };
}

export function useDjAutoMix() {
  const store = useDjStore();
  const library = useDjLibraryStore();
  const hands = useDjHandsStore();
  const dj = useDj();
  const { getNextTrack } = useDjCrate();
  const toast = useToast();
  const { t } = useNuxtApp().$i18n;

  function addMove(move: AiMoveId, details: MoveDetails = {}): void {
    hands.addMove({ actor: 'ai', move, ...details });
  }

  function setKnobs(id: DeckId, values: KnobValues): void {
    for (const knob of KNOBS) {
      const control: ControlId = `${id}-${knob}`;
      if (hands.isClaimed(control) || store.decks[id].knobs[knob] === values[knob]) continue;
      dj.setKnob(id, knob, values[knob]);
      hands.touch(control);
    }
  }

  function setCrossfade(position: number): void {
    if (hands.isClaimed('crossfade') || store.crossfade === position) return;
    dj.moveCrossfade(position);
    hands.touch('crossfade');
  }

  function setRoll(id: DeckId, start: number, beats: number): void {
    const control: ControlId = `${id}-loop`;
    if (hands.isClaimed(control) || store.decks[id].loopBeats === beats) return;
    dj.rollLoop(id, start, beats);
    hands.touch(control);
  }

  function play(id: DeckId): void {
    dj.play(id);
    if (store.decks[id].isPlaying) hands.touch(`${id}-play`);
  }

  function forgetPlan(): void {
    plan.value = null;
    plannedFor = '';
    isMixRequested = false;
  }

  function clearAccent(): void {
    if (!activeAccent) return;
    const { deck } = activeAccent;
    activeAccent = null;
    setDeckEcho(deck, 0, 0.5);
    setKnobs(deck, NEUTRAL_KNOBS);
  }

  function canStartAccent(live: DeckId): boolean {
    const isNeutral = KNOBS.every((knob) => store.decks[live].knobs[knob] === 0);
    const isFree = KNOBS.every((knob) => !hands.isClaimed(`${live}-${knob}`));
    return isNeutral && isFree && hands.getIdleMs() > USER_IDLE_MS;
  }

  function playAccents(live: DeckId): void {
    const { track, features, bars, duration } = store.decks[live];
    if (!library.hasAccents || !track || !features) {
      clearAccent();
      return;
    }
    const position = getDeckPosition(live, LOOKAHEAD_SECONDS);
    if (accentsFor !== track.videoId) {
      accentsFor = track.videoId;
      const until = duration * ACCENTS_UNTIL_SHARE;
      accents = planAccents({ bars, bpm: features.bpm, from: position, until });
    }
    const beat = 60 / features.bpm;
    const latest = plan.value ? getStart(plan.value) - beat : duration;
    const accent = accents.find(
      ({ time, lead }) => position >= time - lead * beat && position < time && time <= latest
    );
    if (!accent) {
      clearAccent();
      return;
    }
    const beatsLeft = (position - accent.time) / beat;
    if (activeAccent?.accent !== accent || activeAccent.deck !== live) {
      clearAccent();
      if (beatsLeft > 1 - accent.lead || !canStartAccent(live)) return;
      activeAccent = { deck: live, accent };
      addMove(accent.style, { deck: live });
    }
    const { knobs, echo } = getAccentState(accent, beatsLeft);
    setKnobs(live, knobs);
    setDeckEcho(live, echo, beat / (1 + store.decks[live].tempo / 100));
  }

  function clearMix(): void {
    const gone = getOtherDeck(target);
    dj.applyEffects(gone, NO_EFFECTS, 0.5);
    setRoll(gone, 0, 0);
    setKnobs(gone, NEUTRAL_KNOBS);
    setKnobs(target, NEUTRAL_KNOBS);
    previousState = null;
    isMixing.value = false;
    forgetPlan();
  }

  function stop(): void {
    if (timer) clearInterval(timer);
    timer = null;
    if (isMixing.value) clearMix();
    clearAccent();
    accentsFor = '';
    forgetPlan();
    easedTempo = null;
    store.isAutoMixing = false;
    hands.reset();
  }

  function handOver(): void {
    if (!isMixing.value) return;
    clearMix();
    addMove('handOver');
  }

  function hasTrack(id: DeckId): boolean {
    return ['loading', 'ready'].includes(store.decks[id].status);
  }

  async function loadNext(id: DeckId): Promise<void> {
    if (isLoadingNext) return;
    isLoadingNext = true;
    try {
      const track = await getNextTrack(failedIds);
      if (!store.isAutoMixing || hasTrack(id)) return;
      if (!track || failedIds.length >= MAX_FAILURES) {
        stop();
        toast.info(t('dj.errors.noNext'));
        return;
      }
      const isPlanned = library.plannedTracks.some(({ videoId }) => videoId === track.videoId);
      ownPickId = isPlanned ? '' : track.videoId;
      addMove('load', { deck: id, title: track.title });
      hands.touch(`${id}-deck`);
      if (await dj.load(id, track)) failedIds = [];
      else if (!hasTrack(id)) failedIds.push(track.videoId);
    } finally {
      isLoadingNext = false;
    }
  }

  function updatePlan(live: DeckId, next: DeckId, position: number): TransitionPlan {
    const liveDeck = store.decks[live];
    const nextDeck = store.decks[next];
    const key = [
      liveDeck.track?.videoId,
      nextDeck.track?.videoId,
      liveDeck.tempo,
      isMixRequested
    ].join('|');
    const current = plan.value;
    const isMissed = current !== null && position > getStart(current) + MISSED_SECONDS;
    if (current && key === plannedFor && !isMissed) return current;
    plannedFor = key;
    plan.value = planTransition({
      isKeyLocked: library.hasKeyLock,
      live: toMixTrack(liveDeck),
      next: toMixTrack(nextDeck),
      from: position,
      isNow: isMixRequested,
      recentStyles
    });
    return plan.value;
  }

  function getStart({ exit, lead, liveBpm }: TransitionPlan): number {
    const live = store.decks[store.liveDeck];
    return exit - ((lead * 60) / liveBpm) * (1 + live.tempo / 100);
  }

  function startMix(id: DeckId, { exit, entry, isSynced, nextTempo }: TransitionPlan): void {
    clearAccent();
    const live = getOtherDeck(id);
    const liveRate = 1 + store.decks[live].tempo / 100;
    target = id;
    mixedTrackId = store.decks[id].track?.videoId ?? '';
    easedTempo = null;
    store.decks[live].isSynced = false;
    if (store.decks[id].tempo !== nextTempo) hands.touch(`${id}-tempo`);
    dj.setTempo(id, nextTempo);
    store.decks[id].isSynced = isSynced;
    const secondsToSwap = (exit - getDeckPosition(live, START_DELAY)) / liveRate;
    dj.seek(id, Math.max(0, entry - secondsToSwap * (1 + nextTempo / 100)));
    hands.touch(`${id}-position`);
    isMixing.value = true;
    previousState = null;
    if (isSynced) hands.touch(`${id}-sync`);
    applyMix();
    play(id);
    if (!store.decks[id].isPlaying) stop();
  }

  function applyMix(): void {
    const current = plan.value;
    if (!current) return;
    const live = getOtherDeck(target);
    const position = getDeckPosition(target, LOOKAHEAD_SECONDS);
    const seconds = (position - current.entry) / (1 + current.nextTempo / 100);
    const beat = (seconds * current.liveBpm) / 60;
    const state = getMixState(current, beat);
    setCrossfade(target === 'b' ? state.crossfade : 1 - state.crossfade);
    setKnobs(target, state.incoming);
    setKnobs(live, state.outgoing);
    dj.applyEffects(live, state, 60 / current.liveBpm);
    if (state.speed < 1 || state.echo > 0) hands.touch(`${live}-platter`);
    if (state.roll > 0) {
      const bpm = store.decks[live].features?.bpm ?? current.liveBpm;
      setRoll(live, current.exit - (ROLL_BEATS * 60) / bpm, state.roll);
    } else if (previousState?.roll) {
      setRoll(live, 0, 0);
    }
    noteMoves(state, current.style);
    previousState = state;
    if (beat >= current.tail && canFinish(beat - current.tail)) finishMix(current.style);
  }

  function noteMoves(state: MixState, style: TransitionStyle): void {
    const live = getOtherDeck(target);
    const isAboutNew = (move: AiMoveId): boolean => move === 'bassOut' || move === 'swap';
    for (const move of getMixMoves(previousState, state)) {
      const deck = isAboutNew(move) ? target : live;
      if (move === 'bassOut' && hands.isClaimed(`${target}-low`)) continue;
      if (move === 'filter' && hands.isClaimed(`${live}-filter`)) continue;
      if (move === 'loop' && hands.isClaimed(`${live}-loop`)) continue;
      if (move === 'swap' && hands.isClaimed('crossfade')) continue;
      addMove(move, {
        deck,
        style: move === 'start' ? style : undefined,
        beats: move === 'loop' ? state.roll : undefined,
        title: move === 'swap' ? store.decks[target].track?.title : undefined
      });
    }
  }

  function canFinish(extraBeats: number): boolean {
    if (!hands.isClaimed('crossfade')) return true;
    const share = target === 'b' ? store.crossfade : 1 - store.crossfade;
    return (
      share >= CROSSFADE_DONE ||
      extraBeats >= LONGEST_WAIT_BEATS ||
      !store.decks[getOtherDeck(target)].isPlaying
    );
  }

  function finishMix(style: TransitionStyle): void {
    recentStyles = [style, ...recentStyles.filter((recent) => recent !== style)].slice(0, 2);
    clearMix();
    dj.unload(getOtherDeck(target));
    hands.releaseDeck(getOtherDeck(target));
    hands.release('crossfade');
    setCrossfade(target === 'b' ? 1 : 0);
    store.decks[target].isSynced = false;
    easedTempo = store.decks[target].tempo;
    easedAt = performance.now();
    if (easedTempo !== 0) addMove('tempo', { deck: target });
  }

  function continueMix(): void {
    const { isPlaying, track } = store.decks[target];
    if (!isPlaying || track?.videoId !== mixedTrackId) clearMix();
    else applyMix();
  }

  function easeTempo(live: DeckId): void {
    if (easedTempo === null) return;
    const { tempo } = store.decks[live];
    if (tempo !== easedTempo || tempo === 0) {
      easedTempo = null;
      return;
    }
    if (performance.now() - easedAt < TEMPO_STEP_MS) return;
    easedAt = performance.now();
    easedTempo = Math.sign(tempo) * Math.max(0, Math.abs(tempo) - TEMPO_STEP);
    dj.setTempo(live, easedTempo);
    hands.touch(`${live}-tempo`);
  }

  function centerOn(live: DeckId): void {
    const goal = live === 'a' ? 0 : 1;
    const step = Math.max(-CROSSFADE_STEP, Math.min(CROSSFADE_STEP, goal - store.crossfade));
    if (step !== 0) setCrossfade(store.crossfade + step);
  }

  function unloadSilentDeck(): void {
    if (hands.getIdleMs() < USER_IDLE_MS) return;
    const silent = store.crossfade <= 0.02 ? 'b' : store.crossfade >= 0.98 ? 'a' : null;
    if (!silent) return;
    dj.unload(silent);
    hands.releaseDeck(silent);
  }

  function replaceOwnPick(next: DeckId, secondsLeft: number): boolean {
    const [planned] = library.plannedTracks;
    const { track } = store.decks[next];
    if (!planned || !track || track.videoId !== ownPickId) return false;
    if (planned.videoId === track.videoId) {
      library.removePlanned(planned.videoId);
      ownPickId = '';
      return false;
    }
    if (isLoadingNext || isMixRequested || secondsLeft < REPLACE_SECONDS) return false;
    dj.unload(next);
    void loadNext(next);
    return true;
  }

  function tick(): void {
    hands.expireTouches();
    if (isMixing.value) {
      continueMix();
      return;
    }
    const { a, b } = store.decks;
    if (a.isPlaying === b.isPlaying) clearAccent();
    if (!a.isPlaying && !b.isPlaying) {
      if (hands.isHeld) return;
      const ready = a.status === 'ready' ? 'a' : b.status === 'ready' ? 'b' : null;
      if (!ready) {
        void loadNext('a');
        return;
      }
      setCrossfade(ready === 'a' ? 0 : 1);
      play(ready);
      if (store.decks[ready].isPlaying) {
        addMove('play', { deck: ready, title: store.decks[ready].track?.title });
      } else {
        stop();
      }
      return;
    }
    if (a.isPlaying && b.isPlaying) {
      unloadSilentDeck();
      return;
    }
    if (hands.getIdleMs() > USER_IDLE_MS) hands.release('crossfade');
    const live = store.liveDeck;
    const next = getOtherDeck(live);
    centerOn(live);
    easeTempo(live);
    playAccents(live);
    if (store.decks[next].status !== 'ready') {
      if (plan.value) forgetPlan();
      if (store.decks[next].status !== 'loading') void loadNext(next);
      return;
    }
    const position = getDeckPosition(live);
    const current = updatePlan(live, next, position);
    if (replaceOwnPick(next, getStart(current) - position)) return;
    if (position >= getStart(current)) startMix(next, current);
  }

  function start(): void {
    if (timer) return;
    failedIds = [];
    hands.reset();
    hands.clearMoves();
    store.isAutoMixing = true;
    timer = setInterval(tick, TICK_MS);
    tick();
  }

  function toggle(): void {
    if (store.isAutoMixing) stop();
    else start();
  }

  function mixNow(): void {
    isMixRequested = true;
  }

  return {
    isMixing: readonly(isMixing),
    plan: readonly(plan),
    getStart,
    handOver,
    start,
    stop,
    toggle,
    mixNow
  };
}
