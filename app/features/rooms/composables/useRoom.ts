import { setPlayerRemote } from '@/features/player/utils/playerRemote';
import { toPlayerTrack } from '@/features/rooms/composables/useRoomSync';
import { getClockOffset } from '@/features/rooms/utils/roomSync';
import { readRoomStream } from '@/features/rooms/utils/roomStream';
import { isTauriApp } from '@/utils/tauri';

import type { PlaybackContext, PlayerRemote, Track } from '@/features/player/types/player.types';
import type {
  ClockSample,
  HealthResponse,
  PendingSeek,
  RoomFetchError,
  RoomSession,
  StreamResult
} from '@/features/rooms/types/rooms.types';
import type {
  RoomEmoji,
  RoomEvent,
  RoomPlaybackAction,
  RoomPreview,
  RoomSettings,
  RoomState,
  RoomTrack
} from '#shared/types/room.types';

const CLOCK_SAMPLES = 4;
const CLOCK_REFRESH_MS = 60_000;
const SILENT_STREAM_MS = 35_000;
const RECONNECT_DELAYS_MS = [500, 1000, 2000, 5000];
const NEXT_RETRY_MS = 3000;
const LASTING_ERRORS = [401, 403, 404, 409];
const MAX_UPCOMING = 100;
const JUMP_SECONDS = 0.6;
const SAVED_CODE_KEY = 'room_code';

let session: RoomSession | null = null;
let clockTimer: ReturnType<typeof setInterval> | null = null;
let lastNext = { itemId: '', at: 0 };
let savedContext: PlaybackContext | null | undefined;
let isSwitchingRoom = false;
let pendingSeek: PendingSeek | null = null;
let confirmedState: RoomState | null = null;

function applyPendingSeek(state: RoomState): RoomState {
  if (!pendingSeek || state.playback.item?.itemId !== pendingSeek.itemId) return state;
  const { positionSeconds, updatedAt } = pendingSeek;
  return { ...state, playback: { ...state.playback, positionSeconds, updatedAt } };
}

function toRoomTrack({ videoId, title, artist, thumbnailUrl, durationSeconds }: Track): RoomTrack {
  return { videoId, title, artist, thumbnailUrl, durationSeconds };
}

function saveCode(code: string | null): void {
  try {
    if (code) sessionStorage.setItem(SAVED_CODE_KEY, code);
    else sessionStorage.removeItem(SAVED_CODE_KEY);
  } catch {
    void 0;
  }
}

function readSavedCode(): string | null {
  try {
    return sessionStorage.getItem(SAVED_CODE_KEY);
  } catch {
    return null;
  }
}

function isLastingError(error: unknown): boolean {
  return LASTING_ERRORS.includes((error as RoomFetchError).status ?? 0);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function useRoom() {
  const roomStore = useRoomStore();
  const playerStore = usePlayerStore();
  const toast = useToast();
  const { t } = useNuxtApp().$i18n;
  const { sync, jump, getTargetPosition, hold, release, hasTrackEnded, startSync, stopSync } =
    useRoomSync();

  function getRoomUrl(path = ''): string {
    return useApiUrl(`/api/rooms/${session?.code ?? ''}${path}`);
  }

  function receive(state: RoomState): void {
    if (session?.code !== state.code) return;
    const previousItemId = roomStore.room?.playback.item?.itemId;
    const previousPosition = getTargetPosition();
    if (!roomStore.applyState(applyPendingSeek(state))) return;
    confirmedState = state;
    const hasJumped =
      previousItemId === state.playback.item?.itemId &&
      Math.abs(getTargetPosition() - previousPosition) > JUMP_SECONDS;
    if (hasJumped) jump();
    else void sync();
  }

  async function measureClock(): Promise<ClockSample> {
    const startedAt = Date.now();
    const { timestamp } = await $fetch<HealthResponse>(useApiUrl('/api/health'));
    const endedAt = Date.now();
    return {
      offsetMs: Date.parse(timestamp) - (startedAt + endedAt) / 2,
      roundTripMs: endedAt - startedAt
    };
  }

  async function syncClock(): Promise<void> {
    const samples: ClockSample[] = [];
    for (let index = 0; index < CLOCK_SAMPLES; index++) {
      const sample = await measureClock().catch(() => null);
      if (sample) samples.push(sample);
    }
    if (samples.length > 0) roomStore.clockOffsetMs = getClockOffset(samples);
  }

  function detach(): void {
    session?.controller.abort();
    session = null;
    saveCode(null);
    if (clockTimer) clearInterval(clockTimer);
    clockTimer = null;
    lastNext = { itemId: '', at: 0 };
    pendingSeek = null;
    confirmedState = null;
    setPlayerRemote(null);
    stopSync();
    roomStore.clear();
    if (savedContext !== undefined) playerStore.playbackContext = savedContext;
    savedContext = undefined;
  }

  function handleEvent(data: string): void {
    const event = JSON.parse(data) as RoomEvent;
    if (event.type === 'state') {
      receive(event.room);
      return;
    }
    if (event.type === 'reaction') {
      roomStore.addReaction(event.reaction);
      return;
    }
    if (isSwitchingRoom) return;
    detach();
    toast.info(t('rooms.closed'));
  }

  async function listenOnce(current: RoomSession): Promise<StreamResult> {
    const attempt = new AbortController();
    const abort = (): void => attempt.abort();
    let silence = setTimeout(abort, SILENT_STREAM_MS);
    current.controller.signal.addEventListener('abort', abort, { once: true });

    try {
      const response = await fetch(getRoomUrl('/events'), {
        signal: attempt.signal,
        cache: 'no-store'
      });
      if (response.status === 403) return 'removed';
      if (LASTING_ERRORS.includes(response.status)) return 'closed';
      if (!response.ok || !response.body) return 'interrupted';
      roomStore.connection = 'connected';
      await readRoomStream(response.body, {
        onEvent: handleEvent,
        onActivity: () => {
          clearTimeout(silence);
          silence = setTimeout(abort, SILENT_STREAM_MS);
        }
      });
    } catch {
      return 'interrupted';
    } finally {
      clearTimeout(silence);
      current.controller.signal.removeEventListener('abort', abort);
    }
    return 'interrupted';
  }

  async function rejoin(): Promise<StreamResult> {
    try {
      receive(await $fetch<RoomState>(getRoomUrl('/join'), { method: 'POST' }));
      return 'rejoined';
    } catch (error) {
      return isLastingError(error) ? 'closed' : 'interrupted';
    }
  }

  async function listen(current: RoomSession): Promise<void> {
    let failures = 0;
    while (session === current) {
      const startedAt = Date.now();
      let result = await listenOnce(current);
      if (session === current && result === 'removed') result = await rejoin();
      if (session !== current) return;
      if (result === 'closed') {
        detach();
        toast.info(t('rooms.closed'));
        return;
      }
      roomStore.connection = 'reconnecting';
      if (result === 'rejoined') {
        failures = 0;
        continue;
      }
      failures = Date.now() - startedAt > SILENT_STREAM_MS ? 0 : failures + 1;
      await wait(RECONNECT_DELAYS_MS[Math.min(failures, RECONNECT_DELAYS_MS.length) - 1] ?? 500);
    }
  }

  async function control(action: RoomPlaybackAction): Promise<void> {
    if (!roomStore.canControl) {
      toast.info(t('rooms.onlyHost'));
      return;
    }
    try {
      receive(await $fetch<RoomState>(getRoomUrl('/playback'), { method: 'POST', body: action }));
    } catch {
      toast.danger(t('rooms.actionFailed'));
    }
  }

  async function seekTo(positionSeconds: number): Promise<void> {
    const itemId = roomStore.room?.playback.item?.itemId;
    if (!itemId || !roomStore.canControl || !confirmedState) {
      await control({ type: 'seek', positionSeconds });
      return;
    }
    const seek: PendingSeek = { itemId, positionSeconds, updatedAt: roomStore.getServerNow() };
    pendingSeek = seek;
    receive(confirmedState);
    await control({ type: 'seek', positionSeconds });
    if (pendingSeek !== seek) return;
    pendingSeek = null;
    if (confirmedState) receive(confirmedState);
  }

  async function addTrack(track: Track): Promise<void> {
    try {
      receive(
        await $fetch<RoomState>(getRoomUrl('/queue'), { method: 'POST', body: toRoomTrack(track) })
      );
      toast.success(t('rooms.trackAdded', { title: track.title }));
    } catch {
      toast.danger(t('rooms.actionFailed'));
    }
  }

  async function removeTrack(itemId: string): Promise<void> {
    try {
      receive(await $fetch<RoomState>(getRoomUrl(`/queue/${itemId}`), { method: 'DELETE' }));
    } catch {
      toast.danger(t('rooms.actionFailed'));
    }
  }

  async function react(emoji: RoomEmoji): Promise<void> {
    await $fetch(getRoomUrl('/reactions'), { method: 'POST', body: { emoji } }).catch(() => {});
  }

  function playNext(): void {
    const item = roomStore.room?.playback.item;
    if (!item) return;
    const hasAsked = lastNext.itemId === item.itemId && Date.now() - lastNext.at < NEXT_RETRY_MS;
    if (hasAsked) return;
    lastNext = { itemId: item.itemId, at: Date.now() };
    void control({ type: 'next', itemId: item.itemId });
  }

  function needsUser(): boolean {
    return roomStore.isHeld || playerStore.error !== null;
  }

  async function loadOwnTrack(isPlaying: boolean): Promise<void> {
    const { currentTrack, queue, currentTimeSeconds } = playerStore;
    if (!currentTrack) return;
    const index = queue.findIndex(({ videoId }) => videoId === currentTrack.videoId);
    await control({
      type: 'load',
      track: toRoomTrack(currentTrack),
      upcoming: index < 0 ? [] : queue.slice(index + 1, index + 1 + MAX_UPCOMING).map(toRoomTrack),
      positionSeconds: currentTimeSeconds,
      isPlaying
    });
  }

  function resume(): void {
    const playback = roomStore.room?.playback;
    if (needsUser()) release();
    if (!playback?.item) void loadOwnTrack(true);
    else if (!playback.isPlaying) void control({ type: 'play' });
  }

  function pause(): void {
    if (roomStore.canControl) void control({ type: 'pause' });
    else hold();
  }

  function toggle(): void {
    if (roomStore.room?.playback.isPlaying && !needsUser()) void control({ type: 'pause' });
    else resume();
  }

  const remote: PlayerRemote = {
    toggle,
    resume,
    pause,
    seek: (positionSeconds) => void seekTo(positionSeconds),
    next: playNext,
    onTrackEnded: () => {
      if (roomStore.canControl && hasTrackEnded()) playNext();
    },
    onInterrupted: () => {
      if (roomStore.room?.playback.isPlaying) roomStore.isHeld = true;
    },
    load: (tracks, startIndex) => {
      const track = tracks[startIndex];
      if (!track) return;
      if (!roomStore.canControl) {
        void addTrack(track);
        return;
      }
      roomStore.isHeld = false;
      void control({
        type: 'load',
        track: toRoomTrack(track),
        upcoming: tracks.slice(startIndex + 1, startIndex + 1 + MAX_UPCOMING).map(toRoomTrack),
        positionSeconds: 0,
        isPlaying: true
      });
    },
    add: (track) => void addTrack(track),
    leave: () => void leave(),
    getNextTrack: () => {
      const [next] = roomStore.room?.queue ?? [];
      return next ? toPlayerTrack(next) : null;
    },
    canControl: () => roomStore.canControl,
    needsUser
  };

  function attach(state: RoomState): void {
    detach();
    savedContext = playerStore.playbackContext;
    session = { code: state.code, controller: new AbortController() };
    saveCode(state.code);
    roomStore.connection = 'connecting';
    roomStore.clockOffsetMs = state.serverTime - Date.now();
    setPlayerRemote(remote);
    receive(state);
    startSync();
    void syncClock();
    clockTimer = setInterval(() => void syncClock(), CLOCK_REFRESH_MS);
    void listen(session);
  }

  async function enter(path: string, body?: RoomSettings): Promise<void> {
    isSwitchingRoom = true;
    try {
      attach(await $fetch<RoomState>(useApiUrl(path), { method: 'POST', body }));
    } finally {
      isSwitchingRoom = false;
    }
  }

  async function openRoom(settings: RoomSettings): Promise<void> {
    const { isPlaying } = playerStore;
    await enter('/api/rooms', settings);
    await loadOwnTrack(isPlaying);
  }

  async function joinRoom(code: string): Promise<void> {
    await enter(`/api/rooms/${encodeURIComponent(code.trim())}/join`);
  }

  async function restoreRoom(): Promise<void> {
    const code = readSavedCode();
    if (!code) return;
    for (const delayMs of [0, ...RECONNECT_DELAYS_MS]) {
      await wait(delayMs);
      if (session) return;
      try {
        await joinRoom(code);
        return;
      } catch (error) {
        if (isLastingError(error)) {
          saveCode(null);
          return;
        }
      }
    }
  }

  function getInviteLink(): string {
    const { baseUrl, siteUrl } = useRuntimeConfig().public;
    const origin = isTauriApp() ? baseUrl || siteUrl : window.location.origin;
    return `${origin.replace(/\/+$/, '')}/room/${roomStore.room?.code ?? ''}`;
  }

  function getErrorText(error: unknown): string {
    const { data } = error as RoomFetchError;
    const key = data?.data?.key;
    return key ? t(`rooms.errors.${key}`) : t('rooms.actionFailed');
  }

  function previewRoom(code: string): Promise<RoomPreview> {
    return $fetch<RoomPreview>(useApiUrl(`/api/rooms/${encodeURIComponent(code.trim())}`));
  }

  async function updateSettings(settings: Partial<RoomSettings>): Promise<void> {
    try {
      receive(await $fetch<RoomState>(getRoomUrl(), { method: 'PATCH', body: settings }));
    } catch {
      toast.danger(t('rooms.actionFailed'));
    }
  }

  async function leave(): Promise<void> {
    if (!session) return;
    const url = getRoomUrl('/leave');
    detach();
    await $fetch(url, { method: 'POST' }).catch(() => {});
  }

  return {
    openRoom,
    joinRoom,
    restoreRoom,
    previewRoom,
    updateSettings,
    addTrack,
    removeTrack,
    react,
    leave,
    getInviteLink,
    getErrorText
  };
}
