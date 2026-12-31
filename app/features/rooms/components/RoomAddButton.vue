<script setup lang="ts">
import type { Track } from '@/features/player/types/player.types';

interface Props {
  track: Track;
}

const props = defineProps<Props>();

const player = usePlayer();
const roomStore = useRoomStore();
</script>

<template>
  <button
    v-if="roomStore.isInRoom"
    type="button"
    class="room-add"
    :aria-label="$t('rooms.addTrack', { title: props.track.title })"
    :data-tooltip="$t('rooms.addToQueue')"
    @click.stop="player.addToQueue(props.track)">
    <AppIcon name="ph:queue" />
  </button>
</template>

<style scoped lang="scss">
.room-add {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-left: auto;
  padding: 0;
  border: 0;
  border-radius: var(--radius-control);
  background: none;
  color: var(--color-text-secondary);
  font-size: 1.25rem;
  cursor: pointer;

  &:hover {
    background: var(--color-surface-raised);
    color: var(--color-text-primary);
  }
}
</style>
