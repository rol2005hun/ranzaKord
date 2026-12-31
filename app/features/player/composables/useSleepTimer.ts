import type { SleepTimerMode } from '../types/player.types';

const sleepTimerEndTime = ref<number | null>(null);
const sleepTimerMode = ref<SleepTimerMode>('off');
const sleepTimerRemaining = ref(0);
const sleepTimerMinutes = ref(0);
const isWaitingForTrackEnd = ref(false);

let tickInterval: ReturnType<typeof setInterval> | null = null;
let pauseCallback: (() => void) | null = null;
let endOfTrackEnabled = false;

function registerPauseCallback(cb: () => void) {
  pauseCallback = cb;
}

function startTimer(minutes: number) {
  const shouldWait = isWaitingForTrackEnd.value;
  clearTimer();
  isWaitingForTrackEnd.value = shouldWait;
  sleepTimerMinutes.value = minutes;
  sleepTimerMode.value = 'timer';
  sleepTimerEndTime.value = Date.now() + minutes * 60 * 1000;

  tickInterval = setInterval(() => {
    const remaining = (sleepTimerEndTime.value ?? 0) - Date.now();
    if (remaining <= 0) {
      if (isWaitingForTrackEnd.value) {
        startEndOfTrack();
        return;
      }
      clearTimer();
      pauseCallback?.();
    } else {
      sleepTimerRemaining.value = Math.ceil(remaining / 1000);
    }
  }, 1000);

  sleepTimerRemaining.value = minutes * 60;
}

function startEndOfTrack() {
  clearTimer();
  sleepTimerMode.value = 'end-of-track';
  isWaitingForTrackEnd.value = true;
  endOfTrackEnabled = true;
}

function setWaitForTrackEnd(shouldWait: boolean): void {
  if (sleepTimerMode.value === 'timer') {
    isWaitingForTrackEnd.value = shouldWait;
  } else if (shouldWait) {
    startEndOfTrack();
  } else {
    clearTimer();
  }
}

function clearTimer() {
  if (tickInterval) {
    clearInterval(tickInterval);
    tickInterval = null;
  }
  sleepTimerMode.value = 'off';
  sleepTimerEndTime.value = null;
  sleepTimerRemaining.value = 0;
  sleepTimerMinutes.value = 0;
  isWaitingForTrackEnd.value = false;
  endOfTrackEnabled = false;
}

function onTrackEnded(): boolean {
  if (endOfTrackEnabled) {
    clearTimer();
    pauseCallback?.();
    return true;
  }
  return false;
}

function formatRemaining(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function useSleepTimer() {
  return {
    sleepTimerMode: readonly(sleepTimerMode),
    sleepTimerRemaining: readonly(sleepTimerRemaining),
    sleepTimerMinutes: readonly(sleepTimerMinutes),
    isWaitingForTrackEnd: readonly(isWaitingForTrackEnd),
    registerPauseCallback,
    startTimer,
    startEndOfTrack,
    setWaitForTrackEnd,
    clearTimer,
    onTrackEnded,
    formatRemaining
  };
}
