<script setup lang="ts">
interface Props {
  title: string;
  description: string;
}

const props = defineProps<Props>();
</script>

<template>
  <div class="error-screen">
    <div class="error-screen__content">
      <div class="error-screen__info">
        <h1 class="error-screen__title">{{ props.title }}</h1>
        <p class="error-screen__description">{{ props.description }}</p>
        <slot />
        <div class="error-screen__actions">
          <slot name="actions" />
        </div>
      </div>
      <div class="error-screen__art">
        <slot name="art" />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.error-screen {
  --btn-radius: var(--radius-control);
  --btn-border-width: 0;
  --btn-padding-y-md: 0.8rem;
  --btn-secondary-background: var(--color-surface-hover);
  --btn-secondary-background-hover: var(--color-surface-raised);

  container: error-screen / inline-size;
  display: flex;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  background: var(--color-bg);
  color: var(--color-text-primary);
  font-family: var(--font-sans);

  &__content {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: center;
    gap: var(--space-10);
    box-sizing: border-box;
    width: 100%;
    max-width: 1500px;
    margin: auto;
    padding: var(--space-10) 5cqi;
  }

  &__info {
    min-width: 0;
  }

  &__title {
    font-size: clamp(2.375rem, 4.6cqi, 4.125rem);
    line-height: 1.04;
    text-wrap: balance;
  }

  &__description {
    max-width: 42ch;
    margin: var(--space-4) 0 0;
    color: var(--color-text-secondary);
    font-size: var(--text-lg);
    line-height: var(--leading-normal);
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: 1.75rem;
  }

  &__art :deep(svg) {
    display: block;
    width: 100%;
    max-height: min(700px, 72vh);
  }

  @container error-screen (max-width: 760px) {
    &__content {
      grid-template-columns: minmax(0, 1fr);
      gap: 1.75rem;
      padding: var(--space-6);
    }

    &__art {
      order: -1;
    }

    &__art :deep(svg) {
      max-height: 290px;
    }
  }
}
</style>
