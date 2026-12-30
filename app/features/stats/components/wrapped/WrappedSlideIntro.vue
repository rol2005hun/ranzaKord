<script setup lang="ts">
import { useStatsStore } from '../../stores/useStatsStore';

const statsStore = useStatsStore();
</script>

<template>
  <div class="slide-intro">
    <div class="slide-intro__content">
      <div class="slide-intro__logo-wrapper">
        <div class="slide-intro__logo">
          <AppIcon name="ph:vinyl-record-duotone" size="5rem" class="slide-intro__logo-icon" />
        </div>
      </div>
      <p class="slide-intro__eyebrow">{{ $t('stats.wrapped.intro.eyebrow') }}</p>
      <h1 class="slide-intro__title">
        {{ $t('stats.wrapped.intro.title') }} {{ statsStore.year }}
      </h1>
      <p class="slide-intro__subtitle">{{ $t('stats.wrapped.intro.subtitle') }}</p>
    </div>
  </div>
</template>

<style scoped lang="scss">
.slide-intro {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: var(--slide-bg);
  color: var(--slide-fg);

  &__content {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: var(--space-8);
    animation: fadeInUp 0.8s cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  &__logo-wrapper {
    position: relative;
    margin-bottom: var(--space-8);
    animation: pulse-glow 3s ease-in-out infinite;
  }

  &__logo {
    width: 140px;
    height: 140px;
    border-radius: var(--radius-full);
    background: var(--slide-panel);
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--slide-line);
  }

  &__logo-icon {
    font-size: 5rem;
    color: var(--slide-fg);
    animation: spin 10s linear infinite;
  }

  &__eyebrow {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    color: var(--slide-fg);
    margin: 0 0 var(--space-4);
    animation: fadeInUp 0.8s 0.1s both;
  }

  &__title {
    font-size: clamp(2.5rem, 8vw, 5rem);
    font-weight: var(--font-weight-heading);
    color: var(--slide-fg);
    margin: 0 0 var(--space-4);
    line-height: var(--leading-tight);
    animation: fadeInUp 0.8s 0.2s both;
  }

  &__subtitle {
    font-size: var(--text-lg);
    color: var(--slide-muted);
    margin: 0;
    animation: fadeInUp 0.8s 0.3s both;
  }
}

@keyframes pulse-glow {
  0%,
  100% {
  }
  50% {
  }
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(30px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
