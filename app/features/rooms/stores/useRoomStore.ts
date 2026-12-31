import type { RoomConnection, ShownReaction } from '../types/rooms.types';
import type { RoomReaction, RoomState } from '#shared/types/room.types';

const MAX_REACTIONS = 40;

export const useRoomStore = defineStore('room', () => {
  const authStore = useAuthStore();
  const room = shallowRef<RoomState | null>(null);
  const connection = ref<RoomConnection>('idle');
  const reactions = ref<ShownReaction[]>([]);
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

  function addReaction(reaction: RoomReaction): void {
    if (document.hidden) return;
    const shown = { ...reaction, offset: Math.random() };
    reactions.value = [...reactions.value, shown].slice(-MAX_REACTIONS);
  }

  function removeReaction(id: string): void {
    reactions.value = reactions.value.filter((reaction) => reaction.id !== id);
  }

  function openEntry(): void {
    if (isInRoom.value) isSheetOpen.value = true;
    else isStartOpen.value = true;
  }

  function clear(): void {
    room.value = null;
    reactions.value = [];
    connection.value = 'idle';
    isHeld.value = false;
    isSheetOpen.value = false;
    isLeaveOpen.value = false;
  }

  return {
    room,
    connection,
    reactions,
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
    addReaction,
    removeReaction,
    openEntry,
    clear
  };
});
