<script setup lang="ts">
import { WRAPPED_LIST_SIZE } from '../../constants/wrapped';
import { getArtistPath } from '../../utils/wrapped';

import type { ArtistImageMap, TopArtistAggregated, WrappedListItem } from '../../types/stats.types';

import WrappedList from './WrappedList.vue';
import WrappedSlide from './WrappedSlide.vue';

interface Props {
  artists: TopArtistAggregated[];
  artistImages: ArtistImageMap;
}

const props = defineProps<Props>();

const { formatNumber } = useWrappedFormat();

const items = computed<WrappedListItem[]>(() =>
  props.artists.slice(0, WRAPPED_LIST_SIZE).map((artist) => ({
    key: artist.name,
    title: artist.name,
    to: getArtistPath(artist.name),
    imageUrl: props.artistImages[artist.name],
    isPending: props.artistImages[artist.name] === undefined,
    value: formatNumber(artist.playCount)
  }))
);
</script>

<template>
  <WrappedSlide :title="$t('stats.wrapped.topArtists.title')">
    <WrappedList is-round :items="items" />
  </WrappedSlide>
</template>
