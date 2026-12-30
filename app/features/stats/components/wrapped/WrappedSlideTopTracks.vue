<script setup lang="ts">
import { WRAPPED_LIST_SIZE } from '../../constants/wrapped';

import type { TopTrackAggregated, WrappedListItem } from '../../types/stats.types';

import WrappedList from './WrappedList.vue';
import WrappedSlide from './WrappedSlide.vue';

interface Props {
  tracks: TopTrackAggregated[];
}

const props = defineProps<Props>();

const { formatNumber } = useWrappedFormat();

const items = computed<WrappedListItem[]>(() =>
  props.tracks.slice(0, WRAPPED_LIST_SIZE).map((track) => ({
    key: track.trackId,
    title: track.title,
    subtitle: track.artist,
    imageUrl: track.thumbnailUrl,
    value: formatNumber(track.playCount)
  }))
);
</script>

<template>
  <WrappedSlide :title="$t('stats.wrapped.topTracks.title')">
    <WrappedList :items="items" />
  </WrappedSlide>
</template>
