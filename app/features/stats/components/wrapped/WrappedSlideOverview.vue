<script setup lang="ts">
import type { ListeningPersona, StatsOverview } from '../../types/stats.types';

interface Props {
  overview: StatsOverview;
}

const props = defineProps<Props>();

const { t, tm } = useI18n();

const PERSONA_ICONS: Record<ListeningPersona, string> = {
  explorer: 'ph:compass-duotone',
  loyalist: 'ph:repeat-duotone',
  marathon: 'ph:flame-duotone',
  skipper: 'ph:lightning-duotone',
  connoisseur: 'ph:crown-duotone'
};

const displayPlays = ref<number>(0);
const displayTracks = ref<number>(0);
const displayArtists = ref<number>(0);
const displayLoyalty = ref<number>(0);

const peakMonthLabel = computed<string>(() => {
  if (props.overview.peakMonth === null) return '—';
  const months = tm('stats.months') as unknown as string[];
  if (Array.isArray(months) && months[props.overview.peakMonth]) {
    return String(months[props.overview.peakMonth]);
  }
  return '—';
});

const personaIcon = computed<string>(() => PERSONA_ICONS[props.overview.persona]);

function animateCount(target: number, output: Ref<number>, durationMs: number): void {
  const start = performance.now();
  function tick(now: number): void {
    const elapsed = now - start;
    const progress = Math.min(1, elapsed / durationMs);
    const eased = 1 - Math.pow(1 - progress, 3);
    output.value = Math.round(target * eased);
    if (progress < 1) {
      requestAnimationFrame(tick);
    }
  }
  requestAnimationFrame(tick);
}

onMounted(() => {
  animateCount(props.overview.totalPlays, displayPlays, 1100);
  animateCount(props.overview.uniqueTracks, displayTracks, 1200);
  animateCount(props.overview.uniqueArtists, displayArtists, 1300);
  animateCount(props.overview.loyaltyRate, displayLoyalty, 1400);
});
</script>

<template>
  <div class="slide-overview">
    <div class="slide-overview__aurora" aria-hidden="true">
      <div class="slide-overview__blob slide-overview__blob--1" />
      <div class="slide-overview__blob slide-overview__blob--2" />
    </div>

    <div class="slide-overview__content">
      <p class="slide-overview__eyebrow">{{ t('stats.wrapped.overview.eyebrow') }}</p>
      <h2 class="slide-overview__title">{{ t('stats.wrapped.overview.title') }}</h2>

      <div class="slide-overview__grid">
        <div class="slide-overview__card" style="--delay: 0.1s">
          <AppIcon name="ph:play-circle-duotone" class="slide-overview__card-icon" />
          <span class="slide-overview__card-value">{{ displayPlays }}</span>
          <span class="slide-overview__card-label">{{ t('stats.metrics.totalPlays') }}</span>
        </div>

        <div class="slide-overview__card" style="--delay: 0.18s">
          <AppIcon name="ph:music-notes-duotone" class="slide-overview__card-icon" />
          <span class="slide-overview__card-value">{{ displayTracks }}</span>
          <span class="slide-overview__card-label">{{ t('stats.metrics.uniqueTracks') }}</span>
        </div>

        <div class="slide-overview__card" style="--delay: 0.26s">
          <AppIcon name="ph:microphone-stage-duotone" class="slide-overview__card-icon" />
          <span class="slide-overview__card-value">{{ displayArtists }}</span>
          <span class="slide-overview__card-label">{{ t('stats.metrics.uniqueArtists') }}</span>
        </div>

        <div class="slide-overview__card" style="--delay: 0.34s">
          <AppIcon name="ph:heart-duotone" class="slide-overview__card-icon" />
          <span class="slide-overview__card-value">{{ displayLoyalty }}%</span>
          <span class="slide-overview__card-label">{{ t('stats.metrics.loyaltyRate') }}</span>
        </div>

        <div class="slide-overview__card slide-overview__card--wide" style="--delay: 0.42s">
          <AppIcon name="ph:calendar-star-duotone" class="slide-overview__card-icon" />
          <span class="slide-overview__card-value slide-overview__card-value--month">
            {{ peakMonthLabel }}
          </span>
          <span class="slide-overview__card-label">{{ t('stats.metrics.peakMonth') }}</span>
        </div>
      </div>

      <div class="slide-overview__persona">
        <div class="slide-overview__persona-badge">
          <AppIcon :name="personaIcon" class="slide-overview__persona-icon" />
        </div>
        <div class="slide-overview__persona-text">
          <span class="slide-overview__persona-eyebrow">
            {{ t('stats.wrapped.overview.personaLabel') }}
          </span>
          <h3 class="slide-overview__persona-title">
            {{ t(`stats.personas.${props.overview.persona}.title`) }}
          </h3>
          <p class="slide-overview__persona-desc">
            {{ t(`stats.personas.${props.overview.persona}.desc`) }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.slide-overview {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: hsl(var(--color-primary-h), 24%, 6%);

  &__aurora {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 0;
  }

  &__blob {
    position: absolute;
    width: 55vw;
    height: 55vw;
    border-radius: 50%;
    filter: blur(90px);
    opacity: 0.42;
    animation: overview-float 11s ease-in-out infinite alternate;

    &--1 {
      top: -18%;
      right: -12%;
      background: hsla(var(--color-primary-h), 85%, 52%, 0.45);
    }

    &--2 {
      bottom: -22%;
      left: -12%;
      background: hsla(calc(var(--color-primary-h) + 55), 80%, 48%, 0.4);
      animation-delay: -5s;
    }
  }

  &__content {
    position: relative;
    z-index: 1;
    width: 100%;
    max-width: 720px;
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
    margin: 0 0 var(--space-2);
    animation: overview-in 0.6s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  &__title {
    font-size: clamp(1.75rem, 4.5vw, 2.75rem);
    font-weight: var(--font-weight-black);
    color: #fff;
    margin: 0 0 var(--space-6);
    animation: overview-in 0.6s 0.08s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  &__grid {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--space-3);
    margin-bottom: var(--space-5);

    @media (max-width: 640px) {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  &__card {
    background: rgba(255, 255, 255, 0.06);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: var(--radius-xl);
    padding: var(--space-4) var(--space-3);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    animation: overview-card 0.65s var(--delay, 0.1s) cubic-bezier(0.34, 1.56, 0.64, 1) both;

    &--wide {
      grid-column: span 4;
      flex-direction: row;
      justify-content: center;
      gap: var(--space-3);
      padding: var(--space-3) var(--space-5);

      @media (max-width: 640px) {
        grid-column: span 2;
      }
    }
  }

  &__card-icon {
    font-size: 1.5rem;
    color: hsl(var(--color-primary-h), var(--color-primary-s), 72%);
  }

  &__card-value {
    font-size: clamp(1.4rem, 3vw, 2rem);
    font-weight: var(--font-weight-black);
    color: #fff;
    font-variant-numeric: tabular-nums;
    line-height: 1.1;

    &--month {
      font-size: clamp(1.1rem, 2.5vw, 1.4rem);
    }
  }

  &__card-label {
    font-size: var(--text-xs);
    color: rgba(255, 255, 255, 0.65);
    font-weight: var(--font-weight-medium);
  }

  &__persona {
    width: 100%;
    display: flex;
    align-items: center;
    gap: var(--space-4);
    text-align: left;
    padding: var(--space-4) var(--space-5);
    border-radius: var(--radius-xl);
    background: linear-gradient(
      135deg,
      hsla(var(--color-primary-h), 80%, 55%, 0.24),
      rgba(255, 255, 255, 0.05)
    );
    border: 1px solid hsla(var(--color-primary-h), 80%, 68%, 0.4);
    box-shadow: 0 12px 36px hsla(var(--color-primary-h), 80%, 40%, 0.22);
    animation: overview-card 0.7s 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  &__persona-badge {
    width: 56px;
    height: 56px;
    flex-shrink: 0;
    border-radius: var(--radius-full);
    display: flex;
    align-items: center;
    justify-content: center;
    background: hsla(var(--color-primary-h), 80%, 55%, 0.25);
    border: 1px solid hsla(var(--color-primary-h), 85%, 72%, 0.5);
    animation: overview-pulse 3s ease-in-out infinite;
  }

  &__persona-icon {
    font-size: 1.85rem;
    color: #fff;
  }

  &__persona-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__persona-eyebrow {
    font-size: 0.7rem;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: hsl(var(--color-primary-h), var(--color-primary-s), 76%);
    font-weight: var(--font-weight-bold);
  }

  &__persona-title {
    margin: 0;
    font-size: var(--text-lg);
    font-weight: var(--font-weight-extrabold);
    color: #fff;
  }

  &__persona-desc {
    margin: 0;
    font-size: var(--text-sm);
    color: rgba(255, 255, 255, 0.72);
  }
}

@keyframes overview-float {
  from {
    transform: translate(0, 0) scale(1);
  }
  to {
    transform: translate(-4%, 4%) scale(1.08);
  }
}

@keyframes overview-in {
  from {
    opacity: 0;
    transform: translateY(18px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes overview-card {
  from {
    opacity: 0;
    transform: translateY(24px) scale(0.94);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes overview-pulse {
  0%,
  100% {
    box-shadow: 0 0 12px hsla(var(--color-primary-h), 80%, 60%, 0.35);
  }
  50% {
    box-shadow: 0 0 28px hsla(var(--color-primary-h), 80%, 60%, 0.7);
  }
}
</style>
