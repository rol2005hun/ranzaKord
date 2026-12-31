<script setup lang="ts">
interface Props {
  title?: string;
  description?: string;
}

const props = withDefaults(defineProps<Props>(), { title: '', description: '' });

const titleId = useId();
provide('settingsItemTitleId', props.title ? titleId : undefined);
</script>

<template>
  <section class="settings-section">
    <div v-if="props.title" class="settings-section__header">
      <h2 :id="titleId" class="settings-section__title">{{ props.title }}</h2>
      <slot name="action" />
    </div>
    <p v-if="props.description" class="settings-section__description">{{ props.description }}</p>
    <slot />
  </section>
</template>

<style lang="scss" scoped>
.settings-section {
  min-width: 0;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    min-height: 32px;
    margin-bottom: var(--space-1);
  }

  &__title {
    font-size: var(--text-xl);
  }

  &__description {
    margin: 0 0 var(--space-4);
    color: var(--color-text-secondary);
    line-height: var(--leading-normal);
  }
}
</style>
