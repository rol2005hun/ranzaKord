<script setup lang="ts">
import { WRAPPED_LIST_SIZE } from '../../constants/wrapped';

import type { TopTrackAggregated, WrappedListItem } from '../../types/stats.types';

import WrappedList from './WrappedList.vue';
import WrappedSlide from './WrappedSlide.vue';

interface Props {
  tracks: TopTrackAggregated[];
  playingTrackId: string | null;
}

const props = defineProps<Props>();
const emit = defineEmits<{ play: [index: number] }>();

const { formatNumber } = useWrappedFormat();

const items = computed<WrappedListItem[]>(() =>
  props.tracks.slice(0, WRAPPED_LIST_SIZE).map((track) => ({
    key: track.trackId,
    title: track.title,
    artist: track.artist,
    isPlaying: track.trackId === props.playingTrackId,
    imageUrl: track.thumbnailUrl,
    value: formatNumber(track.playCount)
  }))
);
</script>

<template>
  <WrappedSlide :title="$t('stats.wrapped.topTracks.title')">
    <WrappedList :items="items" @select="emit('play', $event)" />
  </WrappedSlide>
</template>
