<script setup lang="ts">
const roomStore = useRoomStore();

function getName(sub: string): string {
  return roomStore.room?.members.find((member) => member.sub === sub)?.name.split(' ')[0] ?? '';
}
</script>

<template>
  <Teleport to="body">
    <div class="room-reaction-layer" aria-hidden="true">
      <div
        v-for="reaction in roomStore.reactions"
        :key="reaction.id"
        class="room-reaction-layer__item"
        :style="{ '--reaction-offset': reaction.offset }"
        @animationend.self="roomStore.removeReaction(reaction.id)">
        <span class="room-reaction-layer__emoji">{{ reaction.emoji }}</span>
        <span class="room-reaction-layer__name">{{ getName(reaction.sub) }}</span>
      </div>
    </div>
  </Teleport>
</template>

<style scoped lang="scss">
.room-reaction-layer {
  position: fixed;
  right: 24px;
  bottom: calc(var(--player-height) + var(--space-6));
  z-index: calc(var(--z-player) + 20);
  width: 220px;
  height: min(420px, 60dvh);
  pointer-events: none;

  &__item {
    position: absolute;
    bottom: 0;
    left: calc(var(--reaction-offset) * 72%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    animation: room-reaction-rise 2.8s ease-out forwards;
  }

  &__emoji {
    font-size: 2.5rem;
    line-height: 1;
    animation: room-reaction-sway 1.4s ease-in-out infinite alternate;
  }

  &__name {
    max-width: 90px;
    padding: 1px 8px;
    overflow: hidden;
    border-radius: var(--radius-full);
    background: rgb(0 0 0 / 0.6);
    color: #ffffff;
    font-size: var(--text-xs);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (max-width: 768px) {
    right: 50%;
    bottom: 48dvh;
    width: min(320px, 86vw);
    height: 40dvh;
    transform: translateX(50%);
  }

  @media (prefers-reduced-motion: reduce) {
    &__item {
      animation-name: room-reaction-fade;
    }

    &__emoji {
      animation: none;
    }
  }
}

@keyframes room-reaction-rise {
  0% {
    opacity: 0;
    transform: translateY(0) scale(0.4);
  }

  12% {
    opacity: 1;
    transform: translateY(-24px) scale(1.15);
  }

  70% {
    opacity: 1;
  }

  100% {
    opacity: 0;
    transform: translateY(-320px) scale(1);
  }
}

@keyframes room-reaction-sway {
  from {
    transform: translateX(-9px) rotate(-6deg);
  }

  to {
    transform: translateX(9px) rotate(6deg);
  }
}

@keyframes room-reaction-fade {
  0%,
  100% {
    opacity: 0;
  }

  15%,
  80% {
    opacity: 1;
  }
}
</style>
