<script setup lang="ts">
import type { TopArtistAggregated } from '../../types/stats.types';

import WrappedSlide from './WrappedSlide.vue';

interface Props {
  artist: TopArtistAggregated;
  artistImageUrl?: string;
  communityPercent?: number | null;
}

const props = defineProps<Props>();

const { t } = useI18n({ useScope: 'global' });
const { formatNumber } = useWrappedFormat();

const text = computed<string>(() => {
  const plays = t('stats.wrapped.topArtist.plays', { count: formatNumber(props.artist.playCount) });
  if (!props.communityPercent) return plays;
  return `${plays} ${t('stats.wrapped.topArtist.percentile', { percent: props.communityPercent })}`;
});
</script>

<template>
  <WrappedSlide
    title-size="lg"
    :eyebrow="$t('stats.wrapped.topArtist.eyebrow')"
    :title="artist.name"
    :text="text">
    <template #aside>
      <div class="slide-top-artist__image">
        <AppCoverImage :src="artistImageUrl" :is-pending="artistImageUrl === undefined">
          {{ artist.name.charAt(0) }}
        </AppCoverImage>
      </div>
    </template>
  </WrappedSlide>
</template>

<style scoped lang="scss">
.slide-top-artist__image {
  aspect-ratio: 1;
  border-radius: 50%;
  font-size: clamp(80px, 16cqw, 220px);
}
</style>
