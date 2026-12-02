<script setup lang="ts">
import type { StatsCommunity } from '../../types/stats.types';

interface Props {
  community: StatsCommunity;
  userListenSeconds: number;
}

const props = defineProps<Props>();

const { t } = useI18n();

const barsReady = ref<boolean>(false);

const maxCompareSeconds = computed<number>(() =>
  Math.max(1, props.userListenSeconds, props.community.averageListenSeconds)
);

const userBarPercent = computed<number>(() =>
  barsReady.value
    ? Math.max(8, Math.round((props.userListenSeconds / maxCompareSeconds.value) * 100))
    : 0
);

const avgBarPercent = computed<number>(() =>
  barsReady.value
    ? Math.max(
        8,
        Math.round((props.community.averageListenSeconds / maxCompareSeconds.value) * 100)
      )
    : 0
);

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

function getMedal(rank: number): string {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return `#${rank}`;
}

onMounted(() => {
  requestAnimationFrame(() => {
    barsReady.value = true;
  });
});
</script>

<template>
  <div class="slide-community">
    <div class="slide-community__aurora" aria-hidden="true">
      <div class="slide-community__blob slide-community__blob--1" />
      <div class="slide-community__blob slide-community__blob--2" />
    </div>

    <div class="slide-community__content">
      <p class="slide-community__eyebrow">{{ t('stats.wrapped.community.eyebrow') }}</p>

      <div class="slide-community__hero-badge">
        <AppIcon name="ph:trophy-duotone" class="slide-community__trophy" />
        <span class="slide-community__percentile">
          {{ t('stats.topPercentBadge', { percent: props.community.topPercentile }) }}
        </span>
      </div>

      <p class="slide-community__rank-summary">
        {{
          t('stats.wrapped.community.rankSummary', {
            rank: props.community.rank,
            total: Math.max(1, props.community.totalUsers)
          })
        }}
      </p>

      <div class="slide-community__compare">
        <span class="slide-community__section-label">
          {{ t('stats.wrapped.community.youVsAvg') }}
        </span>
        <div class="slide-community__bar-row">
          <span class="slide-community__bar-name">{{ t('stats.wrapped.community.you') }}</span>
          <div class="slide-community__bar-track">
            <div
              class="slide-community__bar-fill slide-community__bar-fill--user"
              :style="{ width: `${userBarPercent}%` }" />
          </div>
          <span class="slide-community__bar-val">
            {{ formatDuration(props.userListenSeconds) }}
          </span>
        </div>
        <div class="slide-community__bar-row">
          <span class="slide-community__bar-name">{{ t('stats.wrapped.community.average') }}</span>
          <div class="slide-community__bar-track">
            <div
              class="slide-community__bar-fill slide-community__bar-fill--avg"
              :style="{ width: `${avgBarPercent}%` }" />
          </div>
          <span class="slide-community__bar-val">
            {{ formatDuration(props.community.averageListenSeconds) }}
          </span>
        </div>
      </div>

      <div v-if="props.community.leaderboard.length > 0" class="slide-community__leaderboard">
        <span class="slide-community__section-label">
          {{ t('stats.wrapped.community.leaderboard') }}
        </span>
        <div class="slide-community__list">
          <div
            v-for="(entry, idx) in props.community.leaderboard"
            :key="entry.userId"
            class="slide-community__row"
            :class="{ 'slide-community__row--me': entry.isCurrentUser }"
            :style="{ '--delay': `${0.25 + idx * 0.08}s` }">
            <span class="slide-community__medal">{{ getMedal(entry.rank) }}</span>
            <div class="slide-community__avatar">
              <img v-if="entry.picture" :src="entry.picture" :alt="entry.name" />
              <span v-else>{{ entry.name.charAt(0).toUpperCase() }}</span>
            </div>
            <span class="slide-community__name">
              {{ entry.name }}
              <span v-if="entry.isCurrentUser" class="slide-community__you-pill">
                {{ t('stats.youTag') }}
              </span>
            </span>
            <span class="slide-community__time">
              {{ formatDuration(entry.totalListenSeconds) }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.slide-community {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: hsl(calc(var(--color-primary-h) + 15), 25%, 6%);

  &__aurora {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 0;
  }

  &__blob {
    position: absolute;
    width: 58vw;
    height: 58vw;
    border-radius: 50%;
    filter: blur(95px);
    opacity: 0.45;
    animation: community-float 10s ease-in-out infinite alternate;

    &--1 {
      top: -20%;
      left: -10%;
      background: hsla(var(--color-primary-h), 85%, 52%, 0.45);
    }

    &--2 {
      bottom: -20%;
      right: -10%;
      background: hsla(calc(var(--color-primary-h) + 80), 80%, 50%, 0.35);
      animation-delay: -5s;
    }
  }

  &__content {
    position: relative;
    z-index: 1;
    width: 100%;
    max-width: 620px;
    padding: var(--space-8) var(--space-6);
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }

  &__eyebrow {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: hsl(var(--color-primary-h), var(--color-primary-s), 72%);
    margin: 0 0 var(--space-3);
    animation: community-in 0.55s ease both;
  }

  &__hero-badge {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-6);
    border-radius: var(--radius-full);
    background: linear-gradient(
      135deg,
      hsla(var(--color-primary-h), 85%, 55%, 0.32),
      hsla(calc(var(--color-primary-h) + 45), 85%, 55%, 0.2)
    );
    border: 1px solid hsla(var(--color-primary-h), 85%, 72%, 0.5);
    box-shadow: 0 0 36px hsla(var(--color-primary-h), 85%, 55%, 0.35);
    margin-bottom: var(--space-2);
    animation: community-pop 0.7s cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  &__trophy {
    font-size: 2rem;
    color: #fbbf24;
    filter: drop-shadow(0 0 10px rgba(251, 191, 36, 0.6));
  }

  &__percentile {
    font-size: clamp(1.75rem, 5vw, 2.75rem);
    font-weight: var(--font-weight-black);
    color: #fff;
    line-height: 1;
  }

  &__rank-summary {
    margin: 0 0 var(--space-5);
    font-size: var(--text-base);
    color: rgba(255, 255, 255, 0.72);
    animation: community-in 0.6s 0.12s ease both;
  }

  &__section-label {
    display: block;
    text-align: left;
    font-size: 0.72rem;
    font-weight: var(--font-weight-bold);
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: rgba(255, 255, 255, 0.55);
    margin-bottom: var(--space-3);
  }

  &__compare {
    width: 100%;
    padding: var(--space-4);
    border-radius: var(--radius-xl);
    background: rgba(255, 255, 255, 0.05);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border: 1px solid rgba(255, 255, 255, 0.1);
    margin-bottom: var(--space-4);
    animation: community-in 0.6s 0.2s ease both;
  }

  &__bar-row {
    display: grid;
    grid-template-columns: 72px 1fr 64px;
    align-items: center;
    gap: var(--space-3);

    & + & {
      margin-top: var(--space-2);
    }
  }

  &__bar-name {
    text-align: left;
    font-size: var(--text-xs);
    font-weight: var(--font-weight-semibold);
    color: rgba(255, 255, 255, 0.8);
  }

  &__bar-track {
    height: 10px;
    border-radius: var(--radius-full);
    background: rgba(255, 255, 255, 0.1);
    overflow: hidden;
  }

  &__bar-fill {
    height: 100%;
    border-radius: var(--radius-full);
    transition: width 1s cubic-bezier(0.22, 1, 0.36, 1);

    &--user {
      background: linear-gradient(
        90deg,
        hsl(var(--color-primary-h), var(--color-primary-s), 55%),
        hsl(calc(var(--color-primary-h) + 35), 90%, 65%)
      );
      box-shadow: 0 0 12px hsla(var(--color-primary-h), 85%, 60%, 0.6);
    }

    &--avg {
      background: rgba(255, 255, 255, 0.35);
    }
  }

  &__bar-val {
    text-align: right;
    font-size: var(--text-xs);
    font-weight: var(--font-weight-bold);
    color: #fff;
    font-variant-numeric: tabular-nums;
  }

  &__leaderboard {
    width: 100%;
    padding: var(--space-4);
    border-radius: var(--radius-xl);
    background: rgba(255, 255, 255, 0.05);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border: 1px solid rgba(255, 255, 255, 0.1);
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  &__row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-lg);
    background: rgba(255, 255, 255, 0.04);
    animation: community-in 0.55s var(--delay, 0.25s) cubic-bezier(0.22, 1, 0.36, 1) both;

    &--me {
      background: hsla(var(--color-primary-h), 80%, 55%, 0.24);
      border: 1px solid hsla(var(--color-primary-h), 85%, 70%, 0.45);
    }
  }

  &__medal {
    width: 26px;
    text-align: center;
    font-size: var(--text-base);
    font-weight: var(--font-weight-bold);
    color: rgba(255, 255, 255, 0.7);
    flex-shrink: 0;
  }

  &__avatar {
    width: 30px;
    height: 30px;
    border-radius: var(--radius-full);
    overflow: hidden;
    background: rgba(255, 255, 255, 0.14);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--text-xs);
    font-weight: var(--font-weight-bold);
    color: #fff;
    flex-shrink: 0;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__name {
    flex: 1;
    min-width: 0;
    text-align: left;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    color: #fff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  &__you-pill {
    font-size: 0.65rem;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    padding: 2px 6px;
    border-radius: var(--radius-full);
    background: var(--color-primary);
    color: var(--color-primary-foreground);
    font-weight: var(--font-weight-bold);
    flex-shrink: 0;
  }

  &__time {
    font-size: var(--text-xs);
    font-weight: var(--font-weight-bold);
    color: rgba(255, 255, 255, 0.75);
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }
}

@keyframes community-float {
  from {
    transform: translate(0, 0) scale(1);
  }
  to {
    transform: translate(4%, -4%) scale(1.08);
  }
}

@keyframes community-in {
  from {
    opacity: 0;
    transform: translateY(16px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes community-pop {
  from {
    opacity: 0;
    transform: scale(0.8);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
</style>
