<script setup lang="ts">
import type { NewRelease } from '../types/home.types';
import type { AlbumDetail } from '@/features/search/types/search.types';

import HomeReleaseCard from './HomeReleaseCard.vue';
import HomeSectionSlider from './HomeSectionSlider.vue';

const releasesStore = useNewReleasesStore();
const playerStore = usePlayerStore();
const player = usePlayer();
const toast = useToast();
const { t } = useI18n({ useScope: 'global' });

const sectionRef = ref<HTMLElement | null>(null);
const highlightedIds = ref<string[]>([]);
const loadingId = ref('');

watch(
  () => releasesStore.unseenIds,
  (ids) => {
    highlightedIds.value = [...new Set([...highlightedIds.value, ...ids])];
  },
  { immediate: true }
);

useIntersectionObserver(sectionRef, ([entry]) => {
  if (entry?.isIntersecting) releasesStore.markSeen();
});

async function play(release: NewRelease): Promise<void> {
  loadingId.value = release.id;
  try {
    const { tracks } = await $fetch<AlbumDetail>(useApiUrl('/api/album'), {
      query: { id: release.id },
      headers: getAuthHeaders()
    });
    if (loadingId.value !== release.id || tracks.length === 0) return;
    playerStore.playbackContext = {
      type: 'album',
      sourceId: release.id,
      name: release.title,
      currentOffset: tracks.length,
      totalItems: tracks.length
    };
    player.playQueue(
      tracks.map((track) => ({
        videoId: track.id,
        title: track.title,
        artist: track.artist,
        artistId: track.artistId,
        artists: track.artists,
        thumbnailUrl: track.thumbnailUrl || release.thumbnailUrl,
        durationSeconds: track.durationSeconds ?? 0
      })),
      0,
      true
    );
  } catch {
    toast.danger(t('home.releaseFailed'));
  } finally {
    if (loadingId.value === release.id) loadingId.value = '';
  }
}
</script>

<template>
  <section v-if="releasesStore.releases.length > 0" ref="sectionRef">
    <HomeSectionSlider variant="tracks">
      <template #header>
        <h2 class="new-releases-title">{{ $t('home.newForYou') }}</h2>
      </template>
      <HomeReleaseCard
        v-for="release in releasesStore.releases"
        :key="release.id"
        :release="release"
        :is-unseen="highlightedIds.includes(release.id)"
        :is-loading="loadingId === release.id"
        @play="play" />
    </HomeSectionSlider>
  </section>
</template>

<style scoped lang="scss">
.new-releases-title {
  font-size: var(--text-section);
}
</style>
