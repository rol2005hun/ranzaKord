import { getDeckPosition } from '../utils/djEngine';
import { getOtherDeck } from './useDj';

import type { DeckId } from '../types/dj.types';

const TICK_MS = 100;
const MIX_BEATS = 32;
const SHORTEST_MIX_SECONDS = 4;
const MAX_FAILURES = 3;

const isMixing = ref(false);
let timer: ReturnType<typeof setInterval> | null = null;
let target: DeckId = 'b';
let startedAt = 0;
let startedFrom = 0;
let mixSeconds = 0;
let isLoadingNext = false;
let isMixRequested = false;
let failedIds: string[] = [];

export function useDjAutoMix() {
  const store = useDjStore();
  const dj = useDj();
  const { getNextTrack } = useDjCrate();
  const toast = useToast();
  const { t } = useNuxtApp().$i18n;

  function stop(): void {
    if (timer) clearInterval(timer);
    timer = null;
    isMixing.value = false;
    isMixRequested = false;
    store.isAutoMixing = false;
  }

  async function loadNext(id: DeckId): Promise<void> {
    if (isLoadingNext) return;
    const track = getNextTrack(failedIds);
    if (!track || failedIds.length >= MAX_FAILURES) {
      stop();
      toast.info(t('dj.errors.noNext'));
      return;
    }
    isLoadingNext = true;
    const isLoaded = await dj.load(id, track);
    isLoadingNext = false;
    if (isLoaded) failedIds = [];
    else failedIds.push(track.videoId);
  }

  function startMix(id: DeckId): void {
    const live = store.decks[getOtherDeck(id)];
    target = id;
    dj.sync(id);
    dj.goToCue(id, 'start');
    dj.play(id);
    const bpm = dj.getLiveBpm(getOtherDeck(id)) ?? 120;
    const left = (live.duration - getDeckPosition(getOtherDeck(id))) / (1 + live.tempo / 100);
    mixSeconds = Math.max(SHORTEST_MIX_SECONDS, Math.min((MIX_BEATS * 60) / bpm, left - 1));
    startedAt = performance.now();
    startedFrom = store.crossfade;
    isMixing.value = true;
    isMixRequested = false;
  }

  function continueMix(): void {
    const share = Math.min(1, (performance.now() - startedAt) / 1000 / mixSeconds);
    const goal = target === 'b' ? 1 : 0;
    dj.moveCrossfade(startedFrom + (goal - startedFrom) * share);
    if (share < 1) return;
    isMixing.value = false;
    const gone = getOtherDeck(target);
    dj.unload(gone);
  }

  function tick(): void {
    if (isMixing.value) {
      continueMix();
      return;
    }
    const { a, b } = store.decks;
    if (!a.isPlaying && !b.isPlaying) {
      const ready = a.status === 'ready' ? 'a' : b.status === 'ready' ? 'b' : null;
      if (!ready) {
        void loadNext('a');
        return;
      }
      dj.moveCrossfade(ready === 'a' ? 0 : 1);
      dj.play(ready);
      if (!store.decks[ready].isPlaying) stop();
      return;
    }
    const live = store.liveDeck;
    const next = getOtherDeck(live);
    if (store.decks[next].status !== 'ready') {
      if (store.decks[next].status !== 'loading') void loadNext(next);
      return;
    }
    const mixPoint = store.decks[live].cues?.end ?? store.decks[live].duration;
    if (isMixRequested || getDeckPosition(live) >= mixPoint) startMix(next);
  }

  function start(): void {
    if (timer) return;
    failedIds = [];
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

  return { isMixing: readonly(isMixing), start, stop, toggle, mixNow };
}
