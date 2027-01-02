<script setup lang="ts">
import { getTrackArtists } from '@/utils/artist';

import type { LinkableSong } from '@/features/player/types/player.types';

interface Props {
  track: LinkableSong;
}

const props = defineProps<Props>();

const target = computed(() => ({
  path: '/search',
  query: { q: [getTrackArtists(props.track)[0]?.name, props.track.title].filter(Boolean).join(' ') }
}));
</script>

<template>
  <NuxtLink
    :to="target"
    class="app-song-link"
    :aria-label="$t('core.openSong', { title: track.title })"
    @click.stop>
    {{ track.title }}
  </NuxtLink>
</template>

<style scoped lang="scss">
.app-song-link {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  color: inherit;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}
</style>
