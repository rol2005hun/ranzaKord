<script setup lang="ts">
import { buildBars, getPeakIndex, getWrappedDate } from '../../utils/wrapped';

import type { WrappedBar } from '../../types/stats.types';

import WrappedBars from './WrappedBars.vue';
import WrappedSlide from './WrappedSlide.vue';

interface Props {
  year: number;
  totalSeconds: number;
  monthlySeconds?: number[];
  trackedSince?: string | null;
}

const props = withDefaults(defineProps<Props>(), {
  monthlySeconds: () => [],
  trackedSince: null
});

const { t } = useI18n({ useScope: 'global' });
const { formatNumber, formatListenTime, formatDate } = useWrappedFormat();

const SECONDS_IN_HOUR = 3600;
const SECONDS_IN_MINUTE = 60;
const MIN_CHART_MONTHS = 2;

const hasHours = computed<boolean>(() => props.totalSeconds >= SECONDS_IN_HOUR);
const total = computed<string>(() =>
  formatNumber(
    Math.floor(props.totalSeconds / (hasHours.value ? SECONDS_IN_HOUR : SECONDS_IN_MINUTE))
  )
);
const peakMonth = computed<number | null>(() => getPeakIndex(props.monthlySeconds));
const bars = computed<WrappedBar[]>(() =>
  buildBars(
    props.monthlySeconds,
    peakMonth.value === null ? [] : [peakMonth.value],
    props.monthlySeconds.map((_, month) =>
      formatDate(new Date(props.year, month, 1), { month: 'short' }).slice(0, 3)
    )
  )
);
const hasChart = computed<boolean>(
  () => props.monthlySeconds.filter((seconds) => seconds > 0).length >= MIN_CHART_MONTHS
);
const partialText = computed<string>(() => {
  const date = props.trackedSince ? getWrappedDate(props.trackedSince) : null;
  return date
    ? t('stats.wrapped.totalTime.partial', {
        date: formatDate(date, { month: 'long', day: 'numeric' })
      })
    : '';
});
const peakText = computed<string>(() =>
  peakMonth.value === null
    ? ''
    : t('stats.wrapped.totalTime.peak', {
        month: t(`stats.wrapped.totalTime.peakMonths.${peakMonth.value}`),
        time: formatListenTime(props.monthlySeconds[peakMonth.value] ?? 0)
      })
);
const note = computed<string>(() => partialText.value || peakText.value);
</script>

<template>
  <WrappedSlide
    :align="hasChart ? 'between' : 'center'"
    :eyebrow="
      $t(`stats.wrapped.totalTime.${hasHours ? 'hoursEyebrow' : 'minutesEyebrow'}`, { year })
    ">
    <template #subtitle>
      <p class="slide-time__total" :style="{ '--digits': total.length }">{{ total }}</p>
    </template>
    <div v-if="note" class="slide-time__months">
      <WrappedBars v-if="hasChart" :bars="bars" :label="peakText" />
      <p class="slide-time__peak">{{ note }}</p>
    </div>
  </WrappedSlide>
</template>

<style scoped lang="scss">
.slide-time {
  &__total {
    margin: 0;
    font-size: min((100cqw - 144px) / (var(--digits) * 0.62), 31cqw, 62cqh - 170px, 450px);
    font-weight: var(--font-weight-heading);
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.07em;
    line-height: 0.95;
    white-space: nowrap;
  }

  &__months {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  &__peak {
    margin: 0;
    font-size: clamp(17px, 1.5cqw, 21px);
  }
}

@container wrapped (max-width: 700px) {
  .slide-time__total {
    font-size: min((100cqw - 48px) / (var(--digits) * 0.62), 45cqw, 30cqh);
  }
}
</style>
