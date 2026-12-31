<script setup lang="ts">
import { ROOM_REACTIONS } from '#shared/utils/roomReactions';

const roomStore = useRoomStore();
const { react } = useRoom();
</script>

<template>
  <div
    v-if="roomStore.room"
    class="room-reactions"
    role="group"
    :aria-label="$t('rooms.reactions')">
    <button
      v-for="emoji in ROOM_REACTIONS"
      :key="emoji"
      type="button"
      class="room-reactions__button"
      :aria-label="$t('rooms.react', { emoji })"
      @click="react(emoji)">
      {{ emoji }}
    </button>
  </div>
</template>

<style scoped lang="scss">
.room-reactions {
  display: flex;
  flex-shrink: 0;
  justify-content: space-between;
  gap: var(--space-1);

  &__button {
    flex: 1;
    min-width: 0;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-control);
    background: none;
    font-size: 1.5rem;
    line-height: 1;
    cursor: pointer;
    transition: transform var(--transition-fast);

    &:hover {
      background: var(--color-surface-hover);
    }

    &:active {
      transform: scale(1.25);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    &__button {
      transition: none;
    }
  }
}
</style>
