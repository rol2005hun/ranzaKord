import type { RoomConnection } from '../types/rooms.types';
import type { RoomState } from '#shared/types/room.types';

export const useRoomStore = defineStore('room', () => {
  const authStore = useAuthStore();
  const room = shallowRef<RoomState | null>(null);
  const connection = ref<RoomConnection>('idle');
  const clockOffsetMs = ref(0);

  const isInRoom = computed(() => room.value !== null);
  const isHost = computed(
    () => room.value !== null && room.value.hostSub === authStore.currentUser?.sub
  );
  const canControl = computed(() => isHost.value || room.value?.mode === 'commune');

  function applyState(state: RoomState): boolean {
    const current = room.value;
    if (current?.code === state.code && state.revision < current.revision) return false;
    room.value = state;
    return true;
  }

  function getServerNow(): number {
    return Date.now() + clockOffsetMs.value;
  }

  function clear(): void {
    room.value = null;
    connection.value = 'idle';
  }

  return {
    room,
    connection,
    clockOffsetMs,
    isInRoom,
    isHost,
    canControl,
    applyState,
    getServerNow,
    clear
  };
});
