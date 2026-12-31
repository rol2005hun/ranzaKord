<script setup lang="ts">
import type { StatsOverview } from '../../types/stats.types';

import WrappedSlide from './WrappedSlide.vue';

interface Props {
  overview: StatsOverview;
}

const props = defineProps<Props>();

const { t } = useI18n({ useScope: 'global' });
const { formatNumber } = useWrappedFormat();

const figures = computed(() => [
  { label: t('stats.wrapped.overview.plays'), value: formatNumber(props.overview.totalPlays) },
  { label: t('stats.wrapped.overview.tracks'), value: formatNumber(props.overview.uniqueTracks) },
  { label: t('stats.wrapped.overview.artists'), value: formatNumber(props.overview.uniqueArtists) },
  { label: t('stats.wrapped.overview.loyalty'), value: `${props.overview.loyaltyRate}%` }
]);
</script>

<template>
  <WrappedSlide
    :title="$t(`stats.personas.${overview.persona}.title`)"
    :text="$t(`stats.personas.${overview.persona}.desc`)">
    <dl class="slide-overview__figures">
      <div v-for="figure in figures" :key="figure.label" class="slide-overview__figure">
        <dt class="slide-overview__label">{{ figure.label }}</dt>
        <dd class="slide-overview__value">{{ figure.value }}</dd>
      </div>
    </dl>
  </WrappedSlide>
</template>

<style scoped lang="scss">
.slide-overview {
  &__figures {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 24px;
    max-width: 1080px;
    margin: 12px 0 0;
  }

  &__figure {
    display: flex;
    flex-direction: column-reverse;
  }

  &__value {
    margin: 0;
    font-size: clamp(38px, 5.2cqw, 76px);
    font-weight: var(--font-weight-heading);
    letter-spacing: -0.03em;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
  }

  &__label {
    font-size: 17px;
  }
}

@container wrapped (max-width: 700px) {
  .slide-overview__figures {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
