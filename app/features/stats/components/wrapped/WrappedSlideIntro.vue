<script setup lang="ts">
import { WRAPPED_WALL_SIZE } from '../../constants/wrapped';

import type { StatsOverview } from '../../types/stats.types';

import WrappedSlide from './WrappedSlide.vue';

interface Props {
  year: number;
  totalSeconds: number;
  overview: StatsOverview;
  imageUrls: string[];
}

const props = defineProps<Props>();
const emit = defineEmits<{ start: [] }>();

const { formatNumber, formatListenTime } = useWrappedFormat();

const wallImages = computed<string[]>(() => {
  const { imageUrls } = props;
  if (imageUrls.length === 0) return [];
  return Array.from(
    { length: WRAPPED_WALL_SIZE },
    (_, index) => imageUrls[index % imageUrls.length] ?? ''
  );
});
</script>

<template>
  <WrappedSlide
    align="end"
    title-size="xl"
    :title="$t('stats.wrapped.intro.title', { year })"
    :text="
      $t('stats.wrapped.intro.text', {
        time: formatListenTime(totalSeconds),
        tracks: formatNumber(overview.uniqueTracks),
        artists: formatNumber(overview.uniqueArtists)
      })
    ">
    <template #backdrop>
      <div class="slide-intro__wall" aria-hidden="true">
        <span v-for="(url, index) in wallImages" :key="index" class="slide-intro__cover">
          <AppCoverImage :src="url" />
        </span>
      </div>
      <div class="slide-intro__shade" />
    </template>
    <button id="wrapped-start-btn" type="button" class="slide-intro__start" @click="emit('start')">
      {{ $t('stats.wrapped.intro.start') }}
      <AppIcon name="ph:arrow-right-bold" />
    </button>
  </WrappedSlide>
</template>

<style scoped lang="scss">
.slide-intro {
  &__wall {
    position: absolute;
    inset: -12% -8% auto;
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 16px;
    transform: rotate(-8deg);
  }

  &__cover {
    aspect-ratio: 1;
    border-radius: 14px;
  }

  &__shade {
    position: absolute;
    inset: 0;
    background: linear-gradient(transparent 20%, var(--slide-bg) 62%);
  }

  &__start {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    gap: 10px;
    height: 46px;
    padding: 0 24px;
    border: 0;
    border-radius: var(--radius-control);
    background: var(--slide-fg);
    color: var(--slide-bg);
    font: inherit;
    font-weight: var(--font-weight-semibold);
    cursor: pointer;
  }
}

@container wrapped (max-width: 700px) {
  .slide-intro__wall {
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    inset: -6% -14% auto;
  }
}
</style>
