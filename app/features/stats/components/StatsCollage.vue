<script setup lang="ts">
import type { ArtistImageMap, TopArtistAggregated } from '../types/stats.types';

interface Props {
  artists: TopArtistAggregated[];
  images: ArtistImageMap;
}

const props = defineProps<Props>();

const tiles = computed(() => props.artists.slice(0, props.artists.length >= 4 ? 4 : 1));
</script>

<template>
  <div class="stats-collage" :class="{ 'stats-collage--single': tiles.length === 1 }">
    <div v-for="artist in tiles" :key="artist.name" class="stats-collage__tile">
      <AppCoverImage
        :src="images[artist.name]"
        :alt="artist.name"
        :is-pending="images[artist.name] === undefined">
        {{ artist.name.charAt(0) }}
      </AppCoverImage>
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
    min-height: 0;
    font-size: 2rem;
    --cover-position: center 20%;
  }
}
</style>
