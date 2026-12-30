<script setup lang="ts">
interface Props {
  totalSeconds: number;
}

const props = defineProps<Props>();

const hours = computed(() => Math.floor(props.totalSeconds / 3600));
const minutes = computed(() => Math.floor((props.totalSeconds % 3600) / 60));
</script>

<template>
  <div class="slide-time">
    <div class="slide-time__bg-rings">
      <span v-for="i in 5" :key="i" class="slide-time__ring" :style="{ '--i': i }" />
    </div>
    <div class="slide-time__content">
      <p class="slide-time__eyebrow">{{ $t('stats.wrapped.totalTime.eyebrow') }}</p>
      <div class="slide-time__numbers">
        <div v-if="hours > 0" class="slide-time__number-block">
          <span class="slide-time__number">{{ hours }}</span>
          <span class="slide-time__unit">{{ $t('stats.hours') }}</span>
        </div>
        <div class="slide-time__number-block">
          <span class="slide-time__number">{{ minutes }}</span>
          <span class="slide-time__unit">{{ $t('stats.minutes') }}</span>
        </div>
      </div>
      <p class="slide-time__suffix">{{ $t('stats.wrapped.totalTime.suffix') }}</p>
      <div class="slide-time__wave">
        <span v-for="i in 40" :key="i" class="slide-time__wave-bar" :style="{ '--i': i }" />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.slide-time {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: var(--slide-bg);
  color: var(--slide-fg);

  &__bg-rings {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }

  &__ring {
    position: absolute;
    border-radius: 50%;
    border: 1px solid var(--slide-line);
    width: calc(var(--i) * 18vmin);
    height: calc(var(--i) * 18vmin);
    animation: ring-pulse calc(3s + var(--i) * 0.5s) ease-in-out infinite;
    animation-delay: calc(var(--i) * 0.3s);
  }

  &__content {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: var(--space-8);
    gap: var(--space-6);
  }

  &__eyebrow {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    color: var(--slide-muted);
    margin: 0;
    animation: fadeInUp 0.7s both;
  }

  &__numbers {
    display: flex;
    gap: 4rem;
    align-items: flex-end;
    animation: fadeInUp 0.7s 0.15s both;
  }

  &__number-block {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
  }

  &__number {
    color: var(--slide-fg);
    font-size: clamp(4rem, 15vw, 9rem);
    font-weight: var(--font-weight-heading);
    line-height: 1;
  }

  &__unit {
    font-size: var(--text-lg);
    font-weight: var(--font-weight-semibold);
    color: var(--slide-muted);
  }

  &__suffix {
    font-size: var(--text-xl);
    color: var(--slide-muted);
    margin: 0;
    font-weight: var(--font-weight-medium);
    animation: fadeInUp 0.7s 0.3s both;
  }

  &__wave {
    display: flex;
    align-items: flex-end;
    gap: 3px;
    height: 60px;
    animation: fadeInUp 0.7s 0.45s both;
  }

  &__wave-bar {
    width: 4px;
    border-radius: 2px;
    background: var(--slide-fg);
    height: calc(20% + sin(var(--i)) * 80%);
    animation: wave-anim calc(1.2s + var(--i) * 0.05s) ease-in-out infinite alternate;
    animation-delay: calc(var(--i) * 0.04s);
    min-height: 4px;
  }
}

@keyframes ring-pulse {
  0%,
  100% {
    transform: scale(1);
    opacity: 0.6;
  }
  50% {
    transform: scale(1.03);
    opacity: 1;
  }
}

@keyframes wave-anim {
  from {
    height: 8px;
  }
  to {
    height: calc(20px + var(--i) * 1.5px);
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
