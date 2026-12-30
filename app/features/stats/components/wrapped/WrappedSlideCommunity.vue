<script setup lang="ts">
import { buildBars, getDifferenceFromAverage } from '../../utils/wrapped';

import type { CommunityLeaderboardEntry, StatsCommunity } from '../../types/stats.types';

import WrappedSlide from './WrappedSlide.vue';

interface Props {
  community: StatsCommunity;
  userListenSeconds: number;
}

const props = defineProps<Props>();

const { t } = useI18n({ useScope: 'global' });
const { formatNumber, formatListenTime } = useWrappedFormat();
const SIMILAR_PERCENT = 5;

const entries = computed<CommunityLeaderboardEntry[]>(
  () => props.community.neighbors ?? props.community.leaderboard
);
const text = computed<string>(() => {
  const difference = getDifferenceFromAverage(
    props.userListenSeconds,
    props.community.averageListenSeconds
  );
  if (Math.abs(difference) <= SIMILAR_PERCENT) return t('stats.wrapped.community.same');
  return t(`stats.wrapped.community.${difference > 0 ? 'more' : 'less'}`, {
    percent: formatNumber(Math.abs(difference))
  });
});
const comparison = computed(() => {
  const seconds = [props.userListenSeconds, props.community.averageListenSeconds];
  const labels = [t('stats.wrapped.community.you'), t('stats.wrapped.community.average')];
  return buildBars(seconds, [0], labels).map((bar) => ({
    ...bar,
    value: formatListenTime(seconds[bar.key] ?? 0)
  }));
});

function getName(entry: CommunityLeaderboardEntry): string {
  if (entry.isCurrentUser) return t('stats.wrapped.community.you');
  return entry.name || t('stats.wrapped.hiddenListener', { rank: entry.rank });
}
</script>

<template>
  <WrappedSlide
    is-aside-wide
    :title="
      $t('stats.wrapped.community.title', {
        rank: formatNumber(community.rank),
        total: formatNumber(community.totalUsers)
      })
    "
    :text="text">
    <dl class="slide-community__compare">
      <div
        v-for="row in comparison"
        :key="row.key"
        class="slide-community__compare-row"
        :class="{ 'slide-community__compare-row--me': row.isHighlighted }">
        <dt>{{ row.label }}</dt>
        <dd class="slide-community__compare-value">
          <span class="slide-community__bar" :style="{ '--bar-width': `${row.heightPercent}%` }" />
          <span class="slide-community__time">{{ row.value }}</span>
        </dd>
      </div>
    </dl>
    <template #aside>
      <ol class="slide-community__list">
        <li
          v-for="entry in entries"
          :key="entry.userId"
          class="slide-community__entry"
          :class="{ 'slide-community__entry--me': entry.isCurrentUser }">
          <span class="slide-community__rank">{{ entry.rank }}</span>
          <span class="slide-community__avatar">
            <AppCoverImage :src="entry.picture || undefined">
              {{ getName(entry).charAt(0).toUpperCase() }}
            </AppCoverImage>
          </span>
          <NuxtLink
            v-if="entry.name"
            :to="`/user/${entry.userId}`"
            class="slide-community__name slide-community__name--link">
            {{ getName(entry) }}
          </NuxtLink>
          <span v-else class="slide-community__name">{{ getName(entry) }}</span>
          <span class="slide-community__time">
            {{ formatListenTime(entry.totalListenSeconds) }}
          </span>
        </li>
      </ol>
    </template>
  </WrappedSlide>
</template>

<style scoped lang="scss">
.slide-community {
  &__compare {
    display: grid;
    gap: 12px;
    margin: 0;
    font-size: 17px;
  }

  &__compare-row {
    display: grid;
    grid-template-columns: minmax(44px, 120px) minmax(0, 1fr);
    gap: 18px;
    align-items: center;

    &--me {
      font-weight: var(--font-weight-semibold);
    }
  }

  &__compare-value {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 90px;
    gap: 18px;
    align-items: center;
    margin: 0;
  }

  &__bar {
    width: max(14px, var(--bar-width));
    height: 14px;
    border-radius: 7px;
    background: currentColor;
    opacity: 0.4;
  }

  &__compare-row--me &__bar {
    opacity: 1;
  }

  &__time {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  &__list {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__entry {
    position: relative;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 9px 14px;
    border-radius: 14px;
    font-size: 18px;

    &:has(.slide-community__name--link:hover) {
      background: color-mix(in srgb, var(--slide-fg) 12%, transparent);
    }

    &--me {
      background: color-mix(in srgb, var(--slide-fg) 16%, transparent);
      font-weight: var(--font-weight-semibold);
    }
  }

  &__rank {
    min-width: 24px;
    font-variant-numeric: tabular-nums;
  }

  &__avatar {
    flex: none;
    width: 44px;
    height: 44px;
    border-radius: 50%;
  }

  &__name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;

    &--link {
      color: inherit;
      text-decoration: none;

      &::after {
        content: '';
        position: absolute;
        inset: 0;
      }
    }
  }
}

@container wrapped (max-width: 700px) {
  .slide-community {
    &__compare {
      font-size: 15px;
    }

    &__compare-row {
      grid-template-columns: 52px minmax(0, 1fr);
      gap: 10px;
    }

    &__compare-value {
      grid-template-columns: minmax(0, 1fr) 74px;
      gap: 10px;
    }
  }
}

@container wrapped (max-width: 700px) and (max-height: 700px) {
  .slide-community {
    &__entry {
      padding: 3px 10px;
      font-size: 16px;
    }

    &__avatar {
      width: 32px;
      height: 32px;
    }
  }
}
</style>
