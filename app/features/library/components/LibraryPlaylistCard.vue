<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { PlaylistSummary } from '@/features/playlists/types/playlists.types';

interface Props {
  playlist: PlaylistSummary;
}

defineProps<Props>();
</script>

<template>
  <NuxtLink :to="`/playlist/${playlist.id}`" class="library-card">
    <img
      v-if="playlist.imageUrl"
      v-skeleton
      :src="resizeImageUrl(playlist.imageUrl, IMAGE_SIZE.card)"
      alt=""
      loading="lazy"
      class="library-card__cover" />
    <span v-else class="library-card__cover"><AppIcon name="ph:music-notes" /></span>
    <span class="library-card__name">{{ playlist.name }}</span>
    <span class="library-card__count">
      {{ $t('playlists.trackCount', { count: playlist.trackCount }) }}
    </span>
  </NuxtLink>
</template>

<style scoped lang="scss">
.library-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  color: var(--color-text-primary);
  text-decoration: none;

  &__cover {
    display: grid;
    place-items: center;
    width: 100%;
    aspect-ratio: 1;
    margin-bottom: var(--space-3);
    object-fit: cover;
    border-radius: var(--radius-md);
    background: var(--color-surface-raised);
    color: var(--color-text-secondary);
    font-size: 3rem;
  }

  &__name {
    overflow: hidden;
    font-weight: var(--font-weight-medium);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__count {
    color: var(--color-text-secondary);
    font-size: var(--text-xs);
  }
}
</style>
