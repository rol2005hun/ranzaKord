<script setup lang="ts">
import { buildBars, getPeakHours, getPeakShare } from '../../utils/wrapped';

import type { ListeningRhythm, WrappedBar } from '../../types/stats.types';

import WrappedBars from './WrappedBars.vue';
import WrappedSlide from './WrappedSlide.vue';

interface Props {
  rhythm: ListeningRhythm;
}

const props = defineProps<Props>();

const { t } = useI18n({ useScope: 'global' });
const HOURS_IN_DAY = 24;
const LABELLED_HOURS = [6, 12, 18, 23];

const peakHour = computed<number>(() => props.rhythm.peakHour ?? 0);
const share = computed<number>(() => getPeakShare(props.rhythm));
const title = computed<string>(() =>
  t('stats.wrapped.rhythm.title', { hour: t(`stats.wrapped.rhythm.hours.${peakHour.value}`) })
);
const text = computed<string | undefined>(() => {
  if (!props.rhythm.timeOfDayPersona || share.value === 0) return undefined;
  return t('stats.wrapped.rhythm.text', {
    persona: t(`stats.wrapped.rhythm.timePersonas.${props.rhythm.timeOfDayPersona}`),
    percent: share.value,
    from: (peakHour.value - 1 + HOURS_IN_DAY) % HOURS_IN_DAY,
    to: (peakHour.value + 2) % HOURS_IN_DAY
  });
});
const bars = computed<WrappedBar[]>(() =>
  buildBars(
    props.rhythm.hourlyListenSeconds ?? [],
    getPeakHours(peakHour.value),
    Array.from({ length: HOURS_IN_DAY }, (_, hour) => {
      if (hour === 0) return t('stats.wrapped.rhythm.firstHour');
      return LABELLED_HOURS.includes(hour) ? String(hour) : '';
    })
  )
);
</script>

<template>
  <WrappedSlide align="between" :title="title" :text="text">
    <div class="slide-rhythm__chart">
      <WrappedBars v-if="bars.length > 0" is-dense :bars="bars" :label="text ?? title" />
      <p class="slide-rhythm__streak">
        {{
          $t('stats.wrapped.rhythm.streak', {
            streak: rhythm.longestStreakDays,
            days: rhythm.activeDaysCount
          })
        }}
      </p>
    </div>
  </WrappedSlide>
</template>

<style scoped lang="scss">
.slide-rhythm {
  &__chart {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  &__streak {
    max-width: 36ch;
    margin: 0;
    font-size: clamp(17px, 1.5cqw, 21px);
    line-height: 1.45;
  }
}
</style>
