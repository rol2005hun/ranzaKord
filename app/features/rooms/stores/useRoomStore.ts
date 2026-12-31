import type { RoomConnection } from '../types/rooms.types';
import type { RoomState } from '#shared/types/room.types';

export const useRoomStore = defineStore('room', () => {
  const authStore = useAuthStore();
  const room = shallowRef<RoomState | null>(null);
  const connection = ref<RoomConnection>('idle');
  const clockOffsetMs = ref(0);
  const isHeld = ref(false);
  const isStartOpen = ref(false);
  const isSheetOpen = ref(false);
  const isLeaveOpen = ref(false);

  const isInRoom = computed(() => room.value !== null);
  const isHost = computed(
    () => room.value !== null && room.value.hostSub === authStore.currentUser?.sub
  );
  const host = computed(() =>
    room.value?.members.find((member) => member.sub === room.value?.hostSub)
  );
  const canControl = computed(() => isHost.value || room.value?.mode === 'everyone');

  function applyState(state: RoomState): boolean {
    const current = room.value;
    if (current?.code === state.code && state.revision < current.revision) return false;
    room.value = state;
    return true;
  }

  function getServerNow(): number {
    return Date.now() + clockOffsetMs.value;
  }

  function openEntry(): void {
    if (isInRoom.value) isSheetOpen.value = true;
    else isStartOpen.value = true;
  }

  function clear(): void {
    room.value = null;
    connection.value = 'idle';
    isHeld.value = false;
    isSheetOpen.value = false;
    isLeaveOpen.value = false;
  }

  return {
    room,
    connection,
    clockOffsetMs,
    isHeld,
    isStartOpen,
    isSheetOpen,
    isLeaveOpen,
    isInRoom,
    host,
    isHost,
    canControl,
    applyState,
    getServerNow,
    openEntry,
    clear
  };
});
