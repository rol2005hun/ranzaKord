<script setup lang="ts">
import type { RoomMember } from '#shared/types/room.types';

interface Props {
  members: RoomMember[];
  size?: number;
}

const props = withDefaults(defineProps<Props>(), { size: 26 });

const MAX_VISIBLE = 3;

const visibleMembers = computed(() => props.members.slice(0, MAX_VISIBLE));
</script>

<template>
  <span class="room-avatars" :style="{ '--room-avatar-size': `${size}px` }" aria-hidden="true">
    <AppAvatar
      v-for="member in visibleMembers"
      :key="member.sub"
      class="room-avatars__item"
      :src="member.picture"
      :fallback="member.name"
      size="sm" />
  </span>
</template>

<style scoped lang="scss">
.room-avatars {
  display: inline-flex;
  flex-shrink: 0;

  &__item {
    --avatar-size-sm: var(--room-avatar-size);
    --avatar-fallback-bg: var(--color-border-hover);
    --avatar-fallback-color: var(--color-text-primary);

    box-shadow: 0 0 0 2px var(--room-avatar-ring, var(--color-bg));
    font-size: 0.625rem;

    & + & {
      margin-left: calc(var(--space-2) * -1);
    }
  }
}
</style>
