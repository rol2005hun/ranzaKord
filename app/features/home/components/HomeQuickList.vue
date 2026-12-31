<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

const playlistsStore = usePlaylistsStore();
const playlists = computed(() => playlistsStore.playlists.slice(0, 6));
</script>

<template>
  <ClientOnly>
    <div v-if="playlists.length > 0" class="home-quick">
      <NuxtLink
        v-for="playlist in playlists"
        :key="playlist.id"
        :to="`/playlist/${playlist.id}`"
        class="home-quick__item">
        <img
          v-if="playlist.imageUrl"
          v-skeleton
          :src="resizeImageUrl(playlist.imageUrl, IMAGE_SIZE.thumb)"
          alt=""
          class="home-quick__cover" />
        <span v-else class="home-quick__cover"><AppIcon name="ph:music-notes" /></span>
        <span class="home-quick__name">{{ playlist.name }}</span>
      </NuxtLink>
    </div>
  </ClientOnly>
</template>

<style scoped lang="scss">
.home-quick {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-2);
  margin-bottom: var(--space-8);

  @container page (max-width: 640px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @container page (max-width: 340px) {
    grid-template-columns: minmax(0, 1fr);
  }

  &__item {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    overflow: hidden;
    border-radius: var(--radius-lg);
    background: var(--card-surface, var(--color-surface));
    color: var(--color-text-primary);
    font-weight: var(--font-weight-medium);
    text-decoration: none;

    &:hover {
      background: var(--color-surface-hover);
    }
  }

  &__cover {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 56px;
    height: 56px;
    object-fit: cover;
    background: var(--color-surface-raised);
  }

  &__name {
    min-width: 0;
    overflow: hidden;
    padding-right: var(--space-3);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
