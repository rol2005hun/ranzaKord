<script setup lang="ts">
import DjRange from './DjRange.vue';

interface Props {
  modelValue: number;
  label: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:modelValue': [value: number];
}>();

const ARC = 'M10.9 49.1A27 27 0 1 1 49.1 49.1';
const MAX_ANGLE = 135;

const dash = computed(
  () => `0 ${50 + Math.min(props.modelValue, 0) * 50} ${Math.abs(props.modelValue) * 50} ${100 * 2}`
);
</script>

<template>
  <span class="dj-knob">
    <DjRange
      is-hidden
      :model-value="modelValue"
      :label="label"
      :min="-1"
      :max="1"
      :neutral="0"
      :value-text="`${Math.round(modelValue * 100)}%`"
      @update:model-value="emit('update:modelValue', $event)" />
    <svg class="dj-knob__art" viewBox="0 0 60 60" aria-hidden="true">
      <path class="dj-knob__track" :d="ARC" />
      <path class="dj-knob__value" :d="ARC" pathLength="100" :stroke-dasharray="dash" />
      <circle class="dj-knob__cap" cx="30" cy="30" r="19.25" />
      <path
        class="dj-knob__pointer"
        d="M30 12.5V22"
        :transform="`rotate(${modelValue * MAX_ANGLE} 30 30)`" />
    </svg>
  </span>
</template>

<style scoped lang="scss">
.dj-knob {
  position: relative;
  display: block;
  width: var(--knob-size, 56px);
  height: var(--knob-size, 56px);

  &:focus-within {
    border-radius: 50%;
    outline: 2px solid transparent;
  }

  &:has(:focus-visible) {
    outline: 2px solid var(--color-border-focus);
    outline-offset: 2px;
  }

  &__art {
    display: block;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  &__track,
  &__value,
  &__pointer {
    fill: none;
    stroke-width: 3.5;
  }

  &__track {
    stroke: var(--color-border-hover);
    stroke-linecap: round;
  }

  &__value {
    stroke: var(--deck-accent);
  }

  &__cap {
    fill: var(--color-surface-hover);
    stroke: var(--color-border-hover);
    stroke-width: 1.5;
  }

  &__pointer {
    stroke: var(--color-text-primary);
    stroke-linecap: round;
  }
}
</style>
