<script setup lang="ts">
import type { DjMove } from '../types/dj.types';

const VISIBLE_MOVES = 4;

const { t, n } = useI18n({ useScope: 'global' });
const hands = useDjHandsStore();
const library = useDjLibraryStore();

const accentsId = useId();
provide('settingsItemTitleId', accentsId);

const visibleMoves = computed(() => hands.moves.slice(0, VISIBLE_MOVES));

function getText({ actor, move, deck, title, style, knob, beats }: DjMove): string {
  return t(`dj.moves.${actor}.${move}`, {
    deck: deck?.toUpperCase() ?? '',
    title: title ?? '',
    style: style ? t(`dj.auto.styles.${style}`) : '',
    knob: knob ? t(`dj.mixer.${knob}`) : '',
    beats: beats === undefined ? '' : n(beats)
  });
}
</script>

<template>
  <section class="dj-activity" :aria-label="$t('dj.activity.title')">
    <header class="dj-activity__header">
      <h2 class="dj-activity__title">{{ $t('dj.activity.title') }}</h2>
      <AppButton
        v-if="hands.userControls.length > 0"
        variant="secondary"
        size="sm"
        @click="hands.releaseAll()">
        {{ $t('dj.activity.release') }}
      </AppButton>
    </header>
    <TransitionGroup tag="ol" name="dj-move" class="dj-activity__list">
      <li
        v-for="move in visibleMoves"
        :key="move.id"
        class="dj-activity__move"
        :class="`dj-activity__move--${move.actor}`">
        <AppIcon :name="move.actor === 'ai' ? 'ph:robot' : 'ph:hand'" />
        <span class="dj-activity__text">{{ getText(move) }}</span>
      </li>
    </TransitionGroup>
    <div class="dj-activity__option">
      <span :id="accentsId">{{ $t('dj.activity.accents') }}</span>
      <AppToggle v-model="library.hasAccents" />
    </div>
  </section>
</template>

<style scoped lang="scss">
.dj-activity {
  box-sizing: border-box;
  padding: var(--space-4);
  border-radius: var(--radius-xl);
  background: var(--card-surface, var(--color-surface));

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 32px;
    margin-bottom: var(--space-2);
  }

  &__title {
    margin: 0;
    font-size: var(--text-lg);
  }

  &__list {
    position: relative;
    height: 112px;
    margin: 0;
    padding: 0;
    overflow: hidden;
    list-style: none;
  }

  &__move {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: 28px;
    color: var(--color-text-secondary);
    font-size: var(--text-sm);

    &:first-child {
      color: var(--color-text-primary);
      font-weight: var(--font-weight-medium);
    }

    &--user {
      color: var(--color-primary);
    }
  }

  &__option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-top: var(--space-2);
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }

  &__text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.dj-move-enter-active,
.dj-move-move {
  transition:
    opacity 0.25s ease,
    transform 0.25s ease;
}

.dj-move-enter-from {
  opacity: 0;
  transform: translateY(-12px);
}

@media (prefers-reduced-motion: reduce) {
  .dj-move-enter-active,
  .dj-move-move {
    transition: none;
  }
}
</style>
