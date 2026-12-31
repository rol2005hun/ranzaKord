<script setup lang="ts">
import type { RoomMode, RoomSettings } from '#shared/types/room.types';

interface Props {
  mode: RoomMode;
  maxMembers: number;
  minMembers?: number;
}

const props = withDefaults(defineProps<Props>(), { minMembers: 2 });

const emit = defineEmits<{
  change: [settings: Partial<RoomSettings>];
}>();

const MODES: RoomMode[] = ['leader', 'commune'];
const MAX_SEATS = 20;
</script>

<template>
  <div class="room-settings">
    <div class="room-settings__modes" role="group" :aria-label="$t('rooms.whoControls')">
      <button
        v-for="option in MODES"
        :key="option"
        type="button"
        class="room-settings__mode"
        :aria-pressed="props.mode === option"
        @click="emit('change', { mode: option })">
        {{ $t(`rooms.modes.${option}`) }}
      </button>
    </div>
    <p class="room-settings__note">{{ $t(`rooms.modeNotes.${props.mode}`) }}</p>
    <div class="room-settings__seats">
      <span class="room-settings__label">{{ $t('rooms.seats') }}</span>
      <button
        type="button"
        class="room-settings__step"
        :disabled="props.maxMembers <= props.minMembers"
        :aria-label="$t('rooms.fewerSeats')"
        @click="emit('change', { maxMembers: props.maxMembers - 1 })">
        <AppIcon name="ph:minus" />
      </button>
      <output class="room-settings__count">{{ props.maxMembers }}</output>
      <button
        type="button"
        class="room-settings__step"
        :disabled="props.maxMembers >= MAX_SEATS"
        :aria-label="$t('rooms.moreSeats')"
        @click="emit('change', { maxMembers: props.maxMembers + 1 })">
        <AppIcon name="ph:plus" />
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.room-settings {
  &__modes {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }

  &__mode {
    height: 44px;
    padding: 0 var(--space-2);
    border: 0;
    border-radius: var(--radius-control);
    background: var(--color-surface-hover);
    color: var(--color-text-primary);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    cursor: pointer;

    &[aria-pressed='true'] {
      background: var(--color-text-primary);
      color: var(--color-bg);
    }
  }

  &__note {
    margin: var(--space-2) 0 0;
    color: var(--color-text-secondary);
    font-size: 0.8125rem;
    line-height: 1.4;
  }

  &__seats {
    display: flex;
    align-items: center;
    margin-top: var(--space-1);
  }

  &__label {
    flex: 1;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
  }

  &__step {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-control);
    background: none;
    color: var(--color-text-primary);
    font-size: 1.125rem;
    cursor: pointer;

    &:hover:not(:disabled) {
      background: var(--color-surface-hover);
    }

    &:disabled {
      opacity: 0.35;
      cursor: not-allowed;
    }
  }

  &__count {
    min-width: 1.75rem;
    font-weight: var(--font-weight-semibold);
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
}
</style>
