<script setup lang="ts">
import RoomReactionLayer from './RoomReactionLayer.vue';
import RoomStartModal from './RoomStartModal.vue';

const MIN_MEMBERS_WITHOUT_HOST = 2;

const roomStore = useRoomStore();
const { leave, restoreRoom } = useRoom();
const { t } = useI18n();

const leaveText = computed(() => {
  const members = roomStore.room?.members ?? [];
  if (!roomStore.isHost) return t('rooms.leaveGuest');
  const others = members.filter(({ sub }) => sub !== roomStore.room?.hostSub);
  if (others.length === 0) return t('rooms.leaveAlone');
  if (others.length < MIN_MEMBERS_WITHOUT_HOST) return t('rooms.leaveClose');
  return t('rooms.leaveHost', { name: others[0]?.name ?? '' });
});

onMounted(() => {
  onNuxtReady(() => void restoreRoom());
});
</script>

<template>
  <div>
    <RoomStartModal />
    <RoomReactionLayer />
    <FriendInviteCard />
    <AppModal
      v-model="roomStore.isSheetOpen"
      :title="$t('rooms.title')"
      modal-class="room-sheet-modal">
      <RoomPanel class="room-sheet" />
    </AppModal>
    <AppModal v-model="roomStore.isLeaveOpen" :title="$t('rooms.leaveTitle')">
      <p class="room-leave">{{ leaveText }}</p>
      <template #footer>
        <AppButton variant="ghost" @click="roomStore.isLeaveOpen = false">
          {{ $t('core.actions.cancel') }}
        </AppButton>
        <AppButton @click="leave">{{ $t('rooms.leaveConfirm') }}</AppButton>
      </template>
    </AppModal>
  </div>
</template>

<style scoped lang="scss">
.room-sheet {
  --room-panel-padding: 0;
  --room-panel-surface: var(--color-surface-hover);

  height: auto;
}

.room-leave {
  margin: 0;
  color: var(--color-text-secondary);
  line-height: var(--leading-normal);
}
</style>
