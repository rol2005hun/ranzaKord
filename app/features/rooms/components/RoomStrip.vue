<script setup lang="ts">
const roomStore = useRoomStore();
const { t } = useI18n();

const note = computed(() => {
  if (roomStore.room?.mode === 'everyone') return t('rooms.everyoneControls');
  return roomStore.isHost
    ? t('rooms.youControl')
    : t('rooms.nameControls', { name: roomStore.host?.name ?? '' });
});
</script>

<template>
  <button
    v-if="roomStore.room"
    type="button"
    class="room-strip"
    @click="roomStore.isSheetOpen = true">
    <RoomAvatars :members="roomStore.room.members" />
    <span class="room-strip__note">{{ note }}</span>
    <AppIcon name="ph:caret-right" />
  </button>
</template>

<style scoped lang="scss">
.room-strip {
  --room-avatar-ring: var(--color-surface);

  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-3);
  min-height: 52px;
  margin-top: var(--space-5);
  padding: 0 var(--space-4);
  border: 0;
  border-radius: var(--radius-xl);
  background: var(--card-surface, var(--color-surface));
  color: var(--color-text-primary);
  font: inherit;
  font-weight: var(--font-weight-medium);
  text-align: left;
  cursor: pointer;

  &__note {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
