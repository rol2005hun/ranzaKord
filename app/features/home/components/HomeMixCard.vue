<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { DailyMix } from '../types/home.types';

interface Props {
  mix: DailyMix;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'play', mix: DailyMix): void;
}>();

const player = usePlayer();
const playerStore = usePlayerStore();

const isCurrentMix = computed(() => {
  const ctx = playerStore.playbackContext;
  if (!ctx || ctx.type !== 'playlist') return false;
  return ctx.name === props.mix.title;
});

const isPlayingThisMix = computed(() => {
  return isCurrentMix.value && player.isPlaying.value;
});

function onCardClick() {
  if (isCurrentMix.value) {
    player.togglePlay();
  } else {
    emit('play', props.mix);
  }
}
</script>

<template>
  <article
    class="home-mix-card"
    :class="{ 'home-mix-card--active': isCurrentMix }"
    @click="onCardClick">
    <div class="home-mix-card__cover-wrap">
      <div class="home-mix-card__cover">
        <img
          v-if="mix.thumbnailUrl"
          v-skeleton
          :src="resizeImageUrl(mix.thumbnailUrl, IMAGE_SIZE.card)"
          :alt="mix.title"
          class="home-mix-card__img"
          loading="lazy"
          decoding="async" />
        <div v-else class="home-mix-card__placeholder">
          <AppIcon name="ph:music-notes-duotone" />
        </div>

        <button
          class="home-mix-card__play-btn"
          :class="{ 'home-mix-card__play-btn--visible': isCurrentMix }"
          :aria-label="$t('home.playMix')"
          @click.stop="onCardClick">
          <AppSpinner v-if="isCurrentMix && player.isLoading.value" size="sm" />
          <AppIcon v-else-if="isPlayingThisMix" name="ph:pause-fill" />
          <AppIcon v-else name="ph:play-fill" />
        </button>
      </div>
    </div>

    <div class="home-mix-card__info">
      <h3 class="home-mix-card__title">{{ mix.title }}</h3>
      <p class="home-mix-card__artists">{{ mix.artistsSummary }}</p>
    </div>
  </article>
</template>

<style scoped lang="scss">
.home-mix-card {
  display: flex;
  flex-direction: column;
  cursor: pointer;

  &:hover {
    .home-mix-card__play-btn {
      opacity: 1;
      transform: translateY(0);
    }
  }

  &--active .home-mix-card__title {
    color: var(--color-primary);
  }

  &__cover-wrap {
    position: relative;
    width: 100%;
    aspect-ratio: 1;
    margin-bottom: var(--space-3);
  }

  &__cover {
    position: relative;
    width: 100%;
    height: 100%;
    border-radius: var(--radius-md);
    overflow: hidden;
    background: var(--color-surface-raised);
  }

  &__img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  &__placeholder {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--text-4xl);
    color: var(--color-text-muted);
  }

  &__play-btn {
    position: absolute;
    right: var(--space-3);
    bottom: var(--space-3);
    width: 44px;
    height: 44px;
    border-radius: var(--radius-play);
    background: var(--color-primary);
    color: var(--color-primary-foreground);
    --spinner-color: var(--color-primary-foreground);
    border: none;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    font-size: var(--text-lg);
    box-shadow: 0 6px 14px rgba(0, 0, 0, 0.4);
    opacity: 0;
    transform: translateY(8px);
    transition:
      opacity var(--transition-fast),
      transform var(--transition-fast),
      background var(--transition-fast);

    &:hover {
      transform: scale(1.08) !important;
      filter: brightness(1.1);
    }

    &--visible {
      opacity: 1;
      transform: translateY(0);
    }
  }

  &__info {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-height: 48px;
  }

  &__title {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    letter-spacing: normal;
    font-family: inherit;
    color: var(--color-text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__artists {
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
    line-height: var(--leading-normal);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
}
</style>
