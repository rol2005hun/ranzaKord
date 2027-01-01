import type { ControlId, DeckId, DjMove, DjMoveInput, HandAttributes } from '../types/dj.types';

const TOUCH_MS = 700;
const MAX_MOVES = 30;

function isSameMove(first: DjMoveInput, second: DjMoveInput): boolean {
  return (['actor', 'move', 'deck', 'title', 'knob', 'beats'] as const).every(
    (field) => first[field] === second[field]
  );
}

export const useDjHandsStore = defineStore('dj-hands', () => {
  const aiControls = ref<ControlId[]>([]);
  const userControls = ref<ControlId[]>([]);
  const moves = shallowRef<DjMove[]>([]);
  const isHeld = ref(false);
  const touchedUntil = new Map<ControlId, number>();
  let lastId = 0;
  let lastUserAt = 0;

  function touch(control: ControlId): void {
    touchedUntil.set(control, performance.now() + TOUCH_MS);
    if (!aiControls.value.includes(control)) aiControls.value.push(control);
  }

  function expireTouches(): void {
    const now = performance.now();
    const isExpired = (control: ControlId): boolean => (touchedUntil.get(control) ?? 0) <= now;
    if (aiControls.value.some(isExpired)) {
      aiControls.value = aiControls.value.filter((control) => !isExpired(control));
    }
  }

  function noteUser(): void {
    lastUserAt = performance.now();
  }

  function claim(control: ControlId): void {
    noteUser();
    if (!userControls.value.includes(control)) userControls.value.push(control);
  }

  function isClaimed(control: ControlId): boolean {
    return userControls.value.includes(control);
  }

  function release(control: ControlId): void {
    if (!isClaimed(control)) return;
    userControls.value = userControls.value.filter((item) => item !== control);
  }

  function releaseDeck(id: DeckId): void {
    userControls.value = userControls.value.filter((control) => !control.startsWith(`${id}-`));
  }

  function releaseAll(): void {
    userControls.value = [];
  }

  function getIdleMs(): number {
    return performance.now() - lastUserAt;
  }

  function addMove(move: DjMoveInput): void {
    const last = moves.value[0];
    if (last && isSameMove(last, move)) return;
    moves.value = [{ ...move, id: ++lastId }, ...moves.value].slice(0, MAX_MOVES);
  }

  function getHand(control: ControlId): HandAttributes {
    if (isClaimed(control)) return { 'data-hand': 'user' };
    return aiControls.value.includes(control) ? { 'data-hand': 'ai' } : {};
  }

  function reset(): void {
    touchedUntil.clear();
    aiControls.value = [];
    userControls.value = [];
    isHeld.value = false;
  }

  function clearMoves(): void {
    moves.value = [];
  }

  return {
    aiControls,
    userControls,
    moves,
    isHeld,
    touch,
    expireTouches,
    noteUser,
    claim,
    isClaimed,
    release,
    releaseDeck,
    releaseAll,
    getIdleMs,
    addMove,
    getHand,
    reset,
    clearMoves
  };
});
