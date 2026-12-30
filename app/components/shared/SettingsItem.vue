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
  <div class="settings-item">
    <div class="settings-item__info">
      <span v-if="props.title" :id="titleId" class="settings-item__title">{{ props.title }}</span>
      <span v-if="props.description" class="settings-item__desc">{{ props.description }}</span>
      <slot name="info" />
    </div>
    <div class="settings-item__action">
      <slot />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.settings-item {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-3) var(--space-5);
  padding: var(--space-4) 0;

  & + & {
    border-top: 1px solid var(--color-border);
  }

  &__info {
    flex: 1 1 140px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  &__title {
    font-size: var(--text-base);
    font-weight: var(--font-weight-medium);
    color: var(--color-text-primary);
  }

  &__desc {
    max-width: 52ch;
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
  }
}
</style>
