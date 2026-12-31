<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { RecommendedRadio } from '../types/home.types';

interface Props {
  radio: RecommendedRadio;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'play', radio: RecommendedRadio): void;
}>();

const player = usePlayer();
const playerStore = usePlayerStore();

const isCurrentRadio = computed(() => {
  const ctx = playerStore.playbackContext;
  if (!ctx || ctx.type !== 'radio') return false;
  return ctx.name === props.radio.title || ctx.sourceId === props.radio.seedVideoId;
});

const isPlayingThisRadio = computed(() => {
  return isCurrentRadio.value && player.isPlaying.value;
});

function onCardClick() {
  if (isCurrentRadio.value) {
    player.togglePlay();
  } else {
    emit('play', props.radio);
  }
}
</script>

<template>
  <article
    class="home-radio-card"
    :class="{ 'home-radio-card--active': isCurrentRadio }"
    @click="onCardClick">
    <div class="home-radio-card__cover-wrap">
      <div class="home-radio-card__cover">
        <img
          v-if="radio.thumbnailUrl"
          v-skeleton
          :src="resizeImageUrl(radio.thumbnailUrl, IMAGE_SIZE.card)"
          :alt="radio.title"
          class="home-radio-card__img"
          loading="lazy"
          decoding="async" />
        <div v-else class="home-radio-card__placeholder">
          <AppIcon name="ph:broadcast-duotone" />
        </div>

        <div class="home-radio-card__badge-tag">
          <AppIcon name="ph:broadcast-fill" class="home-radio-card__badge-icon" />
          <span>{{ $t('home.radioBadge') }}</span>
        </div>

        <button
          class="home-radio-card__play-btn"
          :class="{ 'home-radio-card__play-btn--visible': isCurrentRadio }"
          :aria-label="$t('home.playRadio')"
          @click.stop="onCardClick">
          <AppSpinner v-if="isCurrentRadio && player.isLoading.value" size="sm" />
          <AppIcon v-else-if="isPlayingThisRadio" name="ph:pause-fill" />
          <AppIcon v-else name="ph:play-fill" />
        </button>
      </div>
    </div>

    <div class="home-radio-card__info">
      <h3 class="home-radio-card__title">{{ radio.title }}</h3>
      <p class="home-radio-card__subtitle">{{ radio.subtitle }}</p>
    </div>
  </article>
</template>

<style scoped lang="scss">
.home-radio-card {
  display: flex;
  flex-direction: column;
  cursor: pointer;

  &:hover {
    .home-radio-card__play-btn {
      opacity: 1;
      transform: translateY(0);
    }
  }

  &--active .home-radio-card__title {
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

  &__badge-tag {
    position: absolute;
    top: var(--space-2);
    left: var(--space-2);
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 8px;
    background: rgba(0, 0, 0, 0.65);
    backdrop-filter: blur(8px);
    border-radius: var(--radius-full);
    font-size: 10px;
    font-weight: var(--font-weight-bold);
    color: #ffffff;
  }

  &__badge-icon {
    font-size: 12px;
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

  &__subtitle {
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
