<script setup lang="ts">
import { getArtistPath } from '../../utils/wrapped';

import type { TopArtistAggregated } from '../../types/stats.types';

import WrappedSlide from './WrappedSlide.vue';

interface Props {
  artist: TopArtistAggregated;
  artistImageUrl?: string;
  smallImageUrl?: string;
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
    <NuxtLink
      id="wrapped-open-artist"
      :to="getArtistPath(artist.name)"
      class="slide-top-artist__link">
      {{ $t('stats.wrapped.topArtist.open') }}
      <AppIcon name="ph:arrow-right-bold" />
    </NuxtLink>
    <template #aside>
      <NuxtLink
        :to="getArtistPath(artist.name)"
        class="slide-top-artist__image"
        tabindex="-1"
        aria-hidden="true">
        <AppCoverImage
          :src="artistImageUrl"
          :fallback-src="smallImageUrl"
          :is-pending="artistImageUrl === undefined">
          {{ artist.name.charAt(0) }}
        </AppCoverImage>
      </NuxtLink>
    </template>
  </WrappedSlide>
</template>

<style scoped lang="scss">
.slide-top-artist {
  &__image {
    display: block;
    aspect-ratio: 1;
    border-radius: 50%;
    color: inherit;
    font-size: clamp(80px, 16cqw, 220px);
    text-decoration: none;
  }

  &__link {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    gap: 10px;
    height: 46px;
    padding: 0 22px;
    border-radius: var(--radius-control);
    background: var(--slide-fg);
    color: var(--slide-bg);
    font-weight: var(--font-weight-semibold);
    text-decoration: none;
  }
}
</style>
