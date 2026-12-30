<script setup lang="ts">
import { resizeImageUrl } from '@/utils/image';

import { getWrappedDate } from '../../utils/wrapped';

import type { BingeRecord, TopTrackAggregated } from '../../types/stats.types';

import WrappedSlide from './WrappedSlide.vue';

interface Props {
  track: TopTrackAggregated;
  bingeRecord?: BingeRecord | null;
  isPlaying: boolean;
}

const props = defineProps<Props>();
const emit = defineEmits<{ play: [] }>();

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
      <AppTrackArtists class="slide-top-track__artist" :track="{ artist: track.artist }" />
    </template>
    <button
      id="wrapped-play-top-track"
      type="button"
      class="slide-top-track__play"
      @click="emit('play')">
      <AppIcon :name="isPlaying ? 'ph:pause-fill' : 'ph:play-fill'" />
      {{ isPlaying ? $t('player.pause') : $t('player.play') }}
    </button>
    <template #aside>
      <button
        type="button"
        class="slide-top-track__cover"
        tabindex="-1"
        aria-hidden="true"
        @click="emit('play')">
        <AppCoverImage
          :src="resizeImageUrl(track.thumbnailUrl, COVER_SIZE)"
          :fallback-src="track.thumbnailUrl">
          <AppIcon name="ph:music-note-fill" />
        </AppCoverImage>
      </button>
    </template>
  </WrappedSlide>
</template>

<style scoped lang="scss">
.slide-top-track {
  &__artist {
    --color-primary: var(--slide-fg);

    margin: 0 0 12px;
    font-size: clamp(17px, 1.5cqw, 21px);
  }

  &__play {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    gap: 10px;
    height: 46px;
    padding: 0 22px;
    border: 0;
    border-radius: var(--radius-control);
    background: var(--slide-fg);
    color: var(--slide-bg);
    font: inherit;
    font-weight: var(--font-weight-semibold);
    cursor: pointer;
  }

  &__cover {
    display: block;
    width: 100%;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    cursor: pointer;
    aspect-ratio: 1;
    border-radius: 18px;
    font-size: clamp(80px, 14cqw, 180px);
  }
}
</style>
