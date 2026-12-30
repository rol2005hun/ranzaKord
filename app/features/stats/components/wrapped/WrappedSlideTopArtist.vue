<script setup lang="ts">
import type { TopArtistAggregated } from '../../types/stats.types';

interface Props {
  artist: TopArtistAggregated;
  artistImageUrl?: string;
  communityPercent?: number | null;
}

defineProps<Props>();
</script>

<template>
  <div class="slide-top-artist">
    <div class="slide-top-artist__content">
      <p class="slide-top-artist__eyebrow">{{ $t('stats.wrapped.topArtist.eyebrow') }}</p>
      <div class="slide-top-artist__image-wrapper">
        <img
          v-if="artistImageUrl"
          :src="artistImageUrl"
          :alt="artist.name"
          class="slide-top-artist__image" />
        <div v-else class="slide-top-artist__image slide-top-artist__image--placeholder">
          <AppIcon name="ph:microphone-stage-fill" size="4rem" />
        </div>
      </div>
      <h2 class="slide-top-artist__name">{{ artist.name }}</h2>
      <div class="slide-top-artist__plays-badge">
        <AppIcon name="ph:play-fill" />
        <span>{{ artist.playCount }} {{ $t('stats.wrapped.topArtist.label') }}</span>
      </div>
      <p v-if="communityPercent" class="slide-top-artist__community-badge">
        {{ $t('stats.wrapped.topArtist.communityPercent', { percent: communityPercent }) }}
      </p>
    </div>
  </div>
</template>

<style scoped lang="scss">
.slide-top-artist {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: var(--slide-bg);
  color: var(--slide-fg);

  &__content {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: var(--space-8);
    gap: var(--space-6);
  }

  &__eyebrow {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    color: var(--slide-fg);
    margin: 0;
    animation: fadeInUp 0.7s both;
  }

  &__image-wrapper {
    position: relative;
    animation: fadeInUp 0.7s 0.1s both;
  }

  &__image {
    position: relative;
    z-index: 1;
    width: clamp(140px, 25vmin, 220px);
    height: clamp(140px, 25vmin, 220px);
    border-radius: 50%;
    object-fit: cover;
    border: 4px solid var(--slide-line);

    &--placeholder {
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--slide-panel);
      color: var(--slide-fg);
      font-size: 4rem;
    }
  }

  &__name {
    font-size: clamp(2rem, 7vw, 4.5rem);
    font-weight: var(--font-weight-heading);
    color: var(--slide-fg);
    margin: 0;
    line-height: var(--leading-tight);
    animation: fadeInUp 0.7s 0.2s both;

    @media (max-width: 480px) {
      font-size: 2rem;
    }
  }

  &__plays-badge {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    background: var(--slide-panel);
    border: 1px solid var(--slide-line);
    color: var(--slide-fg);
    padding: var(--space-2) var(--space-5);
    border-radius: var(--radius-full);
    font-size: var(--text-base);
    font-weight: var(--font-weight-semibold);
    animation: fadeInUp 0.7s 0.3s both;
  }

  &__community-badge {
    margin: var(--space-3) 0 0;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    color: var(--slide-fg);
    animation: fadeInUp 0.7s 0.45s both;
  }
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(30px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
