<script setup lang="ts">
interface Props {
  name: string;
  value: string;
  label: string;
  description?: string;
  checked: boolean;
}

withDefaults(defineProps<Props>(), { description: '' });
const emit = defineEmits<{ select: [] }>();
</script>

<template>
  <label class="theme-option" :class="{ 'theme-option--active': checked }">
    <input
      class="theme-option__input"
      type="radio"
      :name="name"
      :value="value"
      :checked="checked"
      @change="emit('select')" />
    <span class="theme-option__frame"><slot /></span>
    <span class="theme-option__label">{{ label }}</span>
    <span v-if="description" class="theme-option__description">{{ description }}</span>
  </label>
</template>

<style scoped lang="scss">
.theme-option {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: var(--space-2);
  border-radius: var(--radius-lg);
  background: var(--card-surface, var(--color-surface));
  box-shadow: inset 0 0 0 1px var(--color-border);
  cursor: pointer;
  transition: background var(--transition-fast);

  &:hover {
    background: var(--color-surface-hover);
  }

  &--active {
    box-shadow: inset 0 0 0 2px var(--color-text-primary);
  }

  &:has(:focus-visible) {
    outline: 2px solid var(--color-text-primary);
    outline-offset: 2px;
  }

  &__input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  &__frame {
    display: block;
    overflow: hidden;
    margin-bottom: var(--space-2);
    border-radius: var(--radius-sm);
  }

  &__label {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    color: var(--color-text-primary);
  }

  &__description {
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
  }

  @media (max-width: 768px) {
    &__description {
      display: none;
    }
  }
}
</style>
