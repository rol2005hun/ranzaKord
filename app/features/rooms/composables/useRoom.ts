import { setPlayerRemote } from '@/features/player/utils/playerRemote';
import { toPlayerTrack } from '@/features/rooms/composables/useRoomSync';
import { getClockOffset } from '@/features/rooms/utils/roomSync';
import { readRoomStream } from '@/features/rooms/utils/roomStream';
import { isTauriApp } from '@/utils/tauri';

import type { PlayerRemote, Track } from '@/features/player/types/player.types';
import type {
  ClockSample,
  HealthResponse,
  RoomFetchError,
  RoomSession
} from '@/features/rooms/types/rooms.types';
import type {
  RoomEvent,
  RoomPlaybackAction,
  RoomPreview,
  RoomSettings,
  RoomState,
  RoomTrack
} from '#shared/types/room.types';

const CLOCK_SAMPLES = 4;
const CLOCK_REFRESH_MS = 60_000;
const SILENT_STREAM_MS = 50_000;
const RECONNECT_DELAYS_MS = [500, 1000, 2000, 5000];
const NEXT_RETRY_MS = 3000;
const GONE_STATUSES = [401, 403, 404];
const SAVED_CODE_KEY = 'room_code';

let session: RoomSession | null = null;
let clockTimer: ReturnType<typeof setInterval> | null = null;
let lastNext = { itemId: '', at: 0 };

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

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function useRoom() {
  const roomStore = useRoomStore();
  const toast = useToast();
  const { t } = useNuxtApp().$i18n;
  const { sync, reload, startSync, stopSync } = useRoomSync();

  function getRoomUrl(path = ''): string {
    return useApiUrl(`/api/rooms/${session?.code ?? ''}${path}`);
  }

  function receive(state: RoomState): void {
    if (session?.code === state.code && roomStore.applyState(state)) void sync();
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
    setPlayerRemote(null);
    stopSync();
    roomStore.clear();
  }

  function handleEvent(data: string): void {
    const event = JSON.parse(data) as RoomEvent;
    if (event.type === 'state') {
      receive(event.room);
      return;
    }
    detach();
    toast.info(t('rooms.closed'));
  }

  async function listenOnce(current: RoomSession): Promise<boolean> {
    const attempt = new AbortController();
    const abort = (): void => attempt.abort();
    let silence = setTimeout(abort, SILENT_STREAM_MS);
    current.controller.signal.addEventListener('abort', abort, { once: true });

    try {
      const response = await fetch(getRoomUrl('/events'), {
        signal: attempt.signal,
        cache: 'no-store'
      });
      if (GONE_STATUSES.includes(response.status)) return false;
      if (!response.ok || !response.body) return true;
      roomStore.connection = 'connected';
      await readRoomStream(response.body, {
        onEvent: handleEvent,
        onActivity: () => {
          clearTimeout(silence);
          silence = setTimeout(abort, SILENT_STREAM_MS);
        }
      });
    } catch {
      return true;
    } finally {
      clearTimeout(silence);
      current.controller.signal.removeEventListener('abort', abort);
    }
    return true;
  }

  async function listen(current: RoomSession): Promise<void> {
    let failures = 0;
    while (session === current) {
      const startedAt = Date.now();
      const isRoomOpen = await listenOnce(current);
      if (session !== current) return;
      if (!isRoomOpen) {
        detach();
        toast.info(t('rooms.closed'));
        return;
      }
      roomStore.connection = 'reconnecting';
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

  function playNext(): void {
    const item = roomStore.room?.playback.item;
    if (!item) return;
    const hasAsked = lastNext.itemId === item.itemId && Date.now() - lastNext.at < NEXT_RETRY_MS;
    if (hasAsked) return;
    lastNext = { itemId: item.itemId, at: Date.now() };
    void control({ type: 'next', itemId: item.itemId });
  }

  function resume(): void {
    if (usePlayerStore().error) reload();
    if (!roomStore.room?.playback.isPlaying) void control({ type: 'play' });
  }

  function toggle(): void {
    const isStuck = usePlayerStore().error !== null;
    if (roomStore.room?.playback.isPlaying && !isStuck) void control({ type: 'pause' });
    else resume();
  }

  const remote: PlayerRemote = {
    toggle,
    resume,
    pause: () => void control({ type: 'pause' }),
    seek: (positionSeconds) => void control({ type: 'seek', positionSeconds }),
    next: playNext,
    onTrackEnded: () => {
      if (roomStore.canControl) playNext();
    },
    load: (tracks, startIndex) => {
      const track = tracks[startIndex];
      if (!track) return;
      if (!roomStore.canControl) {
        void addTrack(track);
        return;
      }
      const upcoming = tracks.slice(startIndex + 1).map(toRoomTrack);
      void control({ type: 'load', track: toRoomTrack(track), upcoming });
    },
    add: (track) => void addTrack(track),
    leave: () => void leave(),
    getNextTrack: () => {
      const [next] = roomStore.room?.queue ?? [];
      return next ? toPlayerTrack(next) : null;
    },
    canControl: () => roomStore.canControl
  };

  function attach(state: RoomState): void {
    detach();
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

  async function openRoom(settings: RoomSettings): Promise<void> {
    const { currentTrack, currentTimeSeconds, isPlaying } = usePlayerStore();
    attach(await $fetch<RoomState>(useApiUrl('/api/rooms'), { method: 'POST', body: settings }));
    if (!currentTrack || !isPlaying) return;
    await control({ type: 'load', track: toRoomTrack(currentTrack), upcoming: [] });
    await control({ type: 'seek', positionSeconds: currentTimeSeconds });
  }

  async function joinRoom(code: string): Promise<void> {
    const path = `/api/rooms/${encodeURIComponent(code.trim())}/join`;
    attach(await $fetch<RoomState>(useApiUrl(path), { method: 'POST' }));
  }

  async function restoreRoom(): Promise<void> {
    const code = readSavedCode();
    if (session || !code) return;
    await joinRoom(code).catch(() => saveCode(null));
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
    leave,
    getInviteLink,
    getErrorText
  };
}
