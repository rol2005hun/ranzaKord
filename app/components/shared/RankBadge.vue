<script setup lang="ts">
import type { UserRank } from '#shared/types/rank.types';

interface Props {
  rank?: UserRank;
  isOverlay?: boolean;
}

withDefaults(defineProps<Props>(), { rank: undefined, isOverlay: false });
</script>

<template>
  <span
    v-if="rank"
    class="rank-badge"
    :class="[`rank-badge--${rank}`, { 'rank-badge--overlay': isOverlay }]"
    role="img"
    :aria-label="$t(`core.rank.${rank}`)"
    :data-tooltip="isOverlay ? undefined : $t(`core.rank.${rank}`)">
    <AppIcon :name="rank === 'creator' ? 'ph:crown-simple-fill' : 'ph:code-bold'" size="0.85em" />
  </span>
</template>

<style scoped lang="scss">
.rank-badge {
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  box-sizing: border-box;
  width: 1.4em;
  height: 1.4em;
  border-radius: 50%;
  color: #ffffff;
  vertical-align: middle;

  &--developer {
    background: #1f5fd0;
  }

  &--creator {
    background: linear-gradient(135deg, #d42a72, #7c3aed 55%, #2563eb);
  }

  &--overlay {
    position: absolute;
    right: -4px;
    bottom: -3px;
    width: 18px;
    height: 18px;
    font-size: 12px;
    box-shadow: 0 0 0 2px var(--color-bg);
  }
}
</style>
