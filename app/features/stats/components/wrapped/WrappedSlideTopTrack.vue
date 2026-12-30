<script setup lang="ts">
import { resizeImageUrl } from '@/utils/image';

import { getWrappedDate } from '../../utils/wrapped';

import type { BingeRecord, TopTrackAggregated } from '../../types/stats.types';

import WrappedSlide from './WrappedSlide.vue';

interface Props {
  track: TopTrackAggregated;
  bingeRecord?: BingeRecord | null;
}

const props = defineProps<Props>();

const { t } = useI18n({ useScope: 'global' });
const { formatNumber, formatDate } = useWrappedFormat();
const COVER_SIZE = 720;

const text = computed<string>(() => {
  const count = formatNumber(props.track.playCount);
  const { bingeRecord } = props;
  const date = bingeRecord ? getWrappedDate(bingeRecord.dateKey) : null;
  if (bingeRecord?.trackId !== props.track.trackId || !date) {
    return t('stats.wrapped.topTrack.plays', { count });
  }
  return t('stats.wrapped.topTrack.binge', {
    count,
    binge: formatNumber(bingeRecord.count),
    date: formatDate(date, { month: 'long', day: 'numeric' })
  });
});
</script>

<template>
  <WrappedSlide
    title-size="lg"
    :eyebrow="$t('stats.wrapped.topTrack.eyebrow')"
    :title="track.title"
    :text="text">
    <template #subtitle>
      <p class="slide-top-track__artist">{{ track.artist }}</p>
    </template>
    <template #aside>
      <div class="slide-top-track__cover">
        <AppCoverImage :src="resizeImageUrl(track.thumbnailUrl, COVER_SIZE)">
          <AppIcon name="ph:music-note-fill" />
        </AppCoverImage>
      </div>
    </template>
  </WrappedSlide>
</template>

<style scoped lang="scss">
.slide-top-track {
  &__artist {
    margin: 0 0 12px;
    font-size: clamp(17px, 1.5cqw, 21px);
  }

  &__cover {
    aspect-ratio: 1;
    border-radius: 18px;
    font-size: clamp(80px, 14cqw, 180px);
  }
}
</style>
