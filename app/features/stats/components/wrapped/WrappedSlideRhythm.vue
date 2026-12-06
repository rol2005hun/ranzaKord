<script setup lang="ts">
import type { ListeningRhythm, SeasonHighlight, SeasonKey } from '../../types/stats.types';

interface Props {
  rhythm?: ListeningRhythm;
  seasons?: SeasonHighlight[];
}

const props = defineProps<Props>();

const formattedPeakHour = computed<string>(() => {
  const hour = props.rhythm?.peakHour;
  if (hour === null || hour === undefined) return '—';
  return `${String(hour).padStart(2, '0')}:00`;
});

function getSeasonIcon(season: SeasonKey): string {
  switch (season) {
    case 'winter':
      return 'ph:snowflake-duotone';
    case 'spring':
      return 'ph:flower-tulip-duotone';
    case 'summer':
      return 'ph:sun-duotone';
    case 'autumn':
      return 'ph:leaf-duotone';
  }
}
</script>

<template>
  <div class="slide-rhythm">
    <div class="slide-rhythm__aurora" aria-hidden="true">
      <div class="slide-rhythm__blob slide-rhythm__blob--1" />
      <div class="slide-rhythm__blob slide-rhythm__blob--2" />
    </div>

    <div class="slide-rhythm__content">
      <p class="slide-rhythm__eyebrow">{{ $t('stats.wrapped.rhythm.eyebrow') }}</p>
      <h2 class="slide-rhythm__title">{{ $t('stats.wrapped.rhythm.title') }}</h2>

      <div class="slide-rhythm__cards">
        <div class="slide-rhythm__card">
          <AppIcon name="ph:flame-duotone" class="slide-rhythm__card-icon" />
          <span class="slide-rhythm__card-label">{{ $t('stats.wrapped.rhythm.streakLabel') }}</span>
          <span class="slide-rhythm__card-value">
            {{
              $t('stats.wrapped.rhythm.streakDays', {
                count: props.rhythm?.longestStreakDays ?? 0
              })
            }}
          </span>
          <span class="slide-rhythm__card-sub">
            {{
              $t('stats.wrapped.rhythm.activeDays', {
                count: props.rhythm?.activeDaysCount ?? 0
              })
            }}
          </span>
        </div>

        <div class="slide-rhythm__card">
          <AppIcon name="ph:clock-duotone" class="slide-rhythm__card-icon" />
          <span class="slide-rhythm__card-label">
            {{ $t('stats.wrapped.rhythm.peakHourLabel') }}
          </span>
          <span class="slide-rhythm__card-value">{{ formattedPeakHour }}</span>
          <span v-if="props.rhythm?.timeOfDayPersona" class="slide-rhythm__card-sub">
            {{ $t(`stats.wrapped.rhythm.timePersonas.${props.rhythm.timeOfDayPersona}`) }}
          </span>
        </div>
      </div>

      <div v-if="props.seasons && props.seasons.length > 0" class="slide-rhythm__seasons">
        <h3 class="slide-rhythm__seasons-title">{{ $t('stats.wrapped.rhythm.seasonsTitle') }}</h3>
        <div class="slide-rhythm__seasons-grid">
          <div v-for="item in props.seasons" :key="item.season" class="slide-rhythm__season">
            <div class="slide-rhythm__season-head">
              <AppIcon :name="getSeasonIcon(item.season)" />
              <span>{{ $t(`stats.wrapped.rhythm.seasons.${item.season}`) }}</span>
            </div>
            <span class="slide-rhythm__season-artist">
              {{ item.topArtist || $t('stats.wrapped.rhythm.noArtistYet') }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.slide-rhythm {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: linear-gradient(135deg, #0b132b 0%, #1c2541 55%, #0b132b 100%);

  &__aurora {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  &__blob {
    position: absolute;
    border-radius: 50%;
    filter: blur(90px);
    opacity: 0.35;

    &--1 {
      width: 420px;
      height: 420px;
      background: hsl(195, 85%, 52%);
      top: -12%;
      left: -8%;
    }

    &--2 {
      width: 380px;
      height: 380px;
      background: hsl(265, 80%, 58%);
      bottom: -12%;
      right: -8%;
    }
  }

  &__content {
    position: relative;
    z-index: 2;
    width: 100%;
    max-width: 720px;
    padding: 2rem;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1.25rem;
  }

  &__eyebrow {
    font-size: 0.85rem;
    text-transform: uppercase;
    letter-spacing: 0.2em;
    color: rgba(255, 255, 255, 0.72);
    margin: 0;
  }

  &__title {
    font-size: clamp(1.75rem, 4vw, 2.5rem);
    font-weight: 800;
    color: #ffffff;
    margin: 0;
  }

  &__cards {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
    width: 100%;

    @media (max-width: 600px) {
      grid-template-columns: 1fr;
    }
  }

  &__card {
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: var(--radius-xl);
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35rem;
    backdrop-filter: blur(12px);
  }

  &__card-icon {
    font-size: 1.75rem;
    color: #38bdf8;
  }

  &__card-label {
    font-size: 0.8rem;
    color: rgba(255, 255, 255, 0.7);
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  &__card-value {
    font-size: 1.65rem;
    font-weight: 800;
    color: #ffffff;
  }

  &__card-sub {
    font-size: 0.85rem;
    color: #7dd3fc;
    font-weight: 600;
  }

  &__seasons {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  &__seasons-title {
    font-size: 0.9rem;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: rgba(255, 255, 255, 0.75);
    margin: 0;
  }

  &__seasons-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.75rem;

    @media (max-width: 640px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  &__season {
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: var(--radius-lg);
    padding: 0.85rem 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    min-width: 0;
  }

  &__season-head {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    font-size: 0.78rem;
    color: rgba(255, 255, 255, 0.7);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }

  &__season-artist {
    font-size: 0.95rem;
    font-weight: 700;
    color: #ffffff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
