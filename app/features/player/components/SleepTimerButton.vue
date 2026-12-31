<script setup lang="ts">
const { t } = useI18n();
const {
  sleepTimerMode,
  sleepTimerRemaining,
  sleepTimerMinutes,
  isWaitingForTrackEnd,
  startTimer,
  setWaitForTrackEnd,
  clearTimer,
  formatRemaining
} = useSleepTimer();

const OPTIONS = [5, 15, 30, 45, 60, 90];

const isOpen = ref(false);

const isActive = computed(() => sleepTimerMode.value !== 'off');

const statusLabel = computed(() => {
  if (sleepTimerMode.value === 'end-of-track') return t('player.sleepTimerEndOfTrack');
  if (sleepTimerMode.value === 'timer')
    return t('player.sleepTimerActive', { time: formatRemaining(sleepTimerRemaining.value) });
  return null;
});
</script>

<template>
  <div class="sleep-timer">
    <AppTooltip :text="statusLabel ?? t('player.sleepTimer')">
      <button
        type="button"
        class="sleep-timer__btn"
        :class="{ 'sleep-timer__btn--active': isActive }"
        :aria-label="t('player.sleepTimer')"
        aria-haspopup="dialog"
        @click.stop="isOpen = true">
        <AppIcon name="ph:moon" />
        <span v-if="isActive && sleepTimerMode === 'timer'" class="sleep-timer__badge">
          {{ formatRemaining(sleepTimerRemaining) }}
        </span>
      </button>
    </AppTooltip>

    <AppModal v-model="isOpen" is-on-top :title="$t('player.sleepTimerTitle')">
      <div class="sleep-timer-modal">
        <div class="sleep-timer-modal__options">
          <button
            v-for="minutes in OPTIONS"
            :key="minutes"
            type="button"
            class="sleep-timer-modal__option"
            :class="{ 'sleep-timer-modal__option--active': sleepTimerMinutes === minutes }"
            :aria-pressed="sleepTimerMinutes === minutes"
            @click="startTimer(minutes)">
            {{ minutes }}
            <span class="sleep-timer-modal__unit">{{ $t('player.sleepTimerUnit') }}</span>
          </button>
        </div>
        <AppSettingsItem
          :title="$t('player.sleepTimerWait')"
          :description="$t('player.sleepTimerWaitHint')">
          <AppToggle
            :model-value="isWaitingForTrackEnd"
            @update:model-value="setWaitForTrackEnd($event)" />
        </AppSettingsItem>
        <div v-if="isActive" class="sleep-timer-modal__status">
          <span>{{ statusLabel }}</span>
          <AppButton class="sleep-timer-modal__off" variant="ghost" @click="clearTimer">
            {{ $t('player.sleepTimerOff') }}
          </AppButton>
        </div>
      </div>
    </AppModal>
  </div>
</template>

<style scoped lang="scss">
.sleep-timer {
  position: relative;
  display: flex;
  align-items: center;
  flex-shrink: 0;

  &__btn {
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    background: transparent;
    color: var(--color-text-secondary);
    cursor: pointer;
    border-radius: var(--radius-full);
    transition:
      color var(--transition-fast),
      background-color var(--transition-fast);
    font-size: var(--text-xl);
    width: 32px;
    height: 32px;
    position: relative;

    &:hover {
      color: var(--color-text-primary);
      background-color: var(--color-surface-hover);
    }

    &--active {
      color: var(--color-primary);

      &:hover {
        color: var(--color-primary);
      }

      &::after {
        content: '';
        position: absolute;
        bottom: 2px;
        left: 50%;
        transform: translateX(-50%);
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background-color: var(--color-primary);
      }
    }
  }

  &__badge {
    position: absolute;
    bottom: 2px;
    right: -2px;
    font-size: 0.5rem;
    font-weight: 700;
    line-height: 1;
    font-family: inherit;
    color: var(--color-primary);
    background: var(--color-surface);
    border-radius: var(--radius-sm);
    padding: 1px 2px;
    pointer-events: none;
    white-space: nowrap;
  }
}

.sleep-timer-modal {
  &__options {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-2);
    margin-bottom: var(--space-3);
  }

  &__option {
    height: 64px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-md);
    background: var(--color-surface-hover);
    color: var(--color-text-primary);
    font: inherit;
    font-size: 1.1875rem;
    font-weight: var(--font-weight-semibold);
    line-height: 1.3;
    cursor: pointer;

    &:hover {
      background: color-mix(in srgb, var(--color-text-primary) 26%, transparent);
    }

    &--active,
    &--active:hover {
      background: var(--color-primary);
      color: var(--color-primary-foreground);
    }
  }

  &__unit {
    display: block;
    color: var(--color-text-secondary);
    font-size: var(--text-xs);
    font-weight: var(--font-weight-normal);
  }

  &__option--active &__unit {
    color: inherit;
  }

  &__status {
    --btn-radius: var(--radius-control);
    --btn-border-width: 0;
    --btn-padding-y-md: 0.75rem;

    display: flex;
    align-items: center;
    justify-content: space-between;
    font-weight: var(--font-weight-medium);
    font-variant-numeric: tabular-nums;
  }
}
</style>
