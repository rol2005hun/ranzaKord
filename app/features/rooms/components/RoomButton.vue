<script setup lang="ts">
const roomStore = useRoomStore();
const layoutStore = useLayoutStore();
const { t } = useI18n();

const isActive = computed(
  () => layoutStore.isRightSidebarOpen && layoutStore.rightSidebarMode === 'room'
);

const label = computed(() => {
  const { room, isHost, host } = roomStore;
  if (!room) return t('rooms.title');
  return isHost
    ? t('rooms.yourRoom', { count: room.members.length })
    : t('rooms.roomOf', { name: host?.name ?? '' });
});

function handleClick(): void {
  if (!roomStore.isInRoom) {
    roomStore.isStartOpen = true;
  } else if (isActive.value) {
    layoutStore.closeRightSidebar();
  } else {
    layoutStore.openRightSidebar('room');
  }
}
</script>

<template>
  <AppTooltip :text="label">
    <button
      id="player-room-btn"
      type="button"
      class="room-button"
      :class="{ 'room-button--active': isActive && roomStore.isInRoom }"
      :aria-label="label"
      @click="handleClick">
      <template v-if="roomStore.room">
        <RoomAvatars :members="roomStore.room.members" />
        <span class="room-button__label">{{ label }}</span>
      </template>
      <AppIcon v-else name="ph:users-three" />
    </button>
  </AppTooltip>
</template>

<style scoped lang="scss">
.room-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-width: 36px;
  height: 40px;
  padding: 0 var(--space-2);
  border: 0;
  border-radius: var(--radius-lg);
  background: none;
  color: var(--color-text-primary);
  font: inherit;
  font-size: 1.25rem;
  cursor: pointer;

  &:hover,
  &--active {
    --room-avatar-ring: var(--color-surface-hover);

    background: var(--color-surface-hover);
  }

  &__label {
    max-width: 9rem;
    overflow: hidden;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    text-overflow: ellipsis;
    white-space: nowrap;

    @media (max-width: 1280px) {
      display: none;
    }
  }
}
</style>
