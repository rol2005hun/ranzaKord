<script setup lang="ts">
import type { MusicTwinMatch } from '../../types/stats.types';

interface Props {
  twin?: MusicTwinMatch | null;
}

const props = defineProps<Props>();

const twinInitial = computed<string>(() => {
  const name = props.twin?.name?.trim();
  return name ? name.charAt(0).toUpperCase() : '?';
});
</script>

<template>
  <div class="slide-twin">
    <div class="slide-twin__aurora" aria-hidden="true">
      <div class="slide-twin__blob slide-twin__blob--1" />
      <div class="slide-twin__blob slide-twin__blob--2" />
    </div>

    <div class="slide-twin__content">
      <p class="slide-twin__eyebrow">{{ $t('stats.wrapped.twin.eyebrow') }}</p>

      <template v-if="props.twin">
        <h2 class="slide-twin__title">{{ $t('stats.wrapped.twin.title') }}</h2>

        <div class="slide-twin__card">
          <div class="slide-twin__avatar-wrap">
            <img
              v-if="props.twin.picture && !props.twin.isPrivate"
              :src="props.twin.picture"
              :alt="props.twin.name"
              class="slide-twin__avatar" />
            <div v-else class="slide-twin__avatar slide-twin__avatar--placeholder">
              {{ twinInitial }}
            </div>
          </div>

          <h3 class="slide-twin__name">{{ props.twin.name }}</h3>

          <div class="slide-twin__match-badge">
            <AppIcon name="ph:sparkle-fill" />
            <span>
              {{ $t('stats.wrapped.twin.matchLabel', { percent: props.twin.matchPercent }) }}
            </span>
          </div>

          <div v-if="props.twin.sharedArtists.length > 0" class="slide-twin__shared">
            <span class="slide-twin__shared-label">
              {{ $t('stats.wrapped.twin.sharedArtists') }}
            </span>
            <div class="slide-twin__chips">
              <span
                v-for="artist in props.twin.sharedArtists"
                :key="artist"
                class="slide-twin__chip">
                {{ artist }}
              </span>
            </div>
          </div>
        </div>
      </template>

      <template v-else>
        <h2 class="slide-twin__title">{{ $t('stats.wrapped.twin.soloTitle') }}</h2>
        <div class="slide-twin__card">
          <AppIcon name="ph:planet-duotone" class="slide-twin__solo-icon" />
          <p class="slide-twin__solo-desc">{{ $t('stats.wrapped.twin.soloDesc') }}</p>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped lang="scss">
.slide-twin {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: linear-gradient(135deg, #1b1035 0%, #2d1447 50%, #140f2d 100%);

  &__aurora {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  &__blob {
    position: absolute;
    border-radius: 50%;
    filter: blur(95px);
    opacity: 0.35;

    &--1 {
      width: 400px;
      height: 400px;
      background: hsl(310, 82%, 56%);
      top: -10%;
      right: -8%;
    }

    &--2 {
      width: 360px;
      height: 360px;
      background: hsl(245, 80%, 58%);
      bottom: -10%;
      left: -8%;
    }
  }

  &__content {
    position: relative;
    z-index: 2;
    width: 100%;
    max-width: 540px;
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

  &__card {
    width: 100%;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: var(--radius-xl);
    padding: 2rem 1.5rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
    backdrop-filter: blur(12px);
  }

  &__avatar-wrap {
    width: 96px;
    height: 96px;
    border-radius: 50%;
    padding: 3px;
    background: linear-gradient(135deg, #f472b6, #a855f7);
  }

  &__avatar {
    width: 100%;
    height: 100%;
    border-radius: 50%;
    object-fit: cover;

    &--placeholder {
      background: #1f1638;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 2rem;
      font-weight: 800;
      color: #ffffff;
    }
  }

  &__name {
    font-size: 1.5rem;
    font-weight: 800;
    color: #ffffff;
    margin: 0;
  }

  &__match-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.45rem 1rem;
    border-radius: var(--radius-full);
    background: rgba(244, 114, 182, 0.2);
    border: 1px solid rgba(244, 114, 182, 0.45);
    color: #fbcfe8;
    font-weight: 700;
    font-size: 0.95rem;
  }

  &__shared {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    width: 100%;
    margin-top: 0.25rem;
  }

  &__shared-label {
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: rgba(255, 255, 255, 0.65);
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.5rem;
  }

  &__chip {
    padding: 0.35rem 0.75rem;
    border-radius: var(--radius-full);
    background: rgba(255, 255, 255, 0.1);
    color: #ffffff;
    font-size: 0.85rem;
    font-weight: 600;
  }

  &__solo-icon {
    font-size: 3rem;
    color: #f472b6;
  }

  &__solo-desc {
    font-size: 1rem;
    color: rgba(255, 255, 255, 0.8);
    margin: 0;
    line-height: 1.5;
  }
}
</style>
