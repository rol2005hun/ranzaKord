<script setup lang="ts">
import type { TopArtistAggregated } from '../types/stats.types';

interface Props {
  artists: TopArtistAggregated[];
  images: Record<string, string>;
}

const props = defineProps<Props>();

const tiles = computed(() => props.artists.slice(0, props.artists.length >= 4 ? 4 : 1));
</script>

<template>
  <div class="stats-collage" :class="{ 'stats-collage--single': tiles.length === 1 }">
    <div v-for="artist in tiles" :key="artist.name" class="stats-collage__tile">
      <img
        v-if="images[artist.name]"
        :src="images[artist.name]"
        :alt="artist.name"
        class="stats-collage__image" />
      <AppIcon v-else name="ph:microphone-stage-fill" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.stats-collage {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: inherit;

  &--single {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
  }

  &__tile {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 0;
    background: var(--color-surface-raised);
    color: var(--color-text-secondary);
    font-size: var(--text-xl);
  }

  &__image {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 20%;
  }
}
</style>
