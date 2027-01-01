<script setup lang="ts">
interface Props {
  modelValue: number;
  label: string;
  min?: number;
  max?: number;
  step?: number;
  neutral?: number;
  isVertical?: boolean;
  isHidden?: boolean;
  valueText?: string;
}

const props = withDefaults(defineProps<Props>(), {
  min: 0,
  max: 1,
  step: 0.01,
  neutral: undefined,
  isVertical: false,
  isHidden: false,
  valueText: undefined
});

const emit = defineEmits<{
  'update:modelValue': [value: number];
}>();

function onInput(event: Event): void {
  emit('update:modelValue', Number((event.target as HTMLInputElement).value));
}

function reset(): void {
  if (props.neutral !== undefined) emit('update:modelValue', props.neutral);
}
</script>

<template>
  <input
    type="range"
    class="dj-range"
    :class="{ 'dj-range--vertical': isVertical, 'dj-range--hidden': isHidden }"
    :min="min"
    :max="max"
    :step="step"
    :value="modelValue"
    :aria-label="label"
    :aria-valuetext="valueText"
    @input="onInput"
    @dblclick="reset" />
</template>

<style scoped lang="scss">
@mixin thumb($width, $height, $angle) {
  width: $width;
  height: $height;
  border: 0;
  border-radius: 6px;
  background: linear-gradient(
    $angle,
    var(--deck-metal, var(--color-text-secondary)) 44%,
    #111111 44% 56%,
    var(--deck-metal, var(--color-text-secondary)) 56%
  );
}

.dj-range {
  --thumb-offset-y: -20px;
  --thumb-offset-x: 0px;

  flex: 1;
  width: 100%;
  min-width: 0;
  height: 48px;
  margin: 0;
  appearance: none;
  background: none;
  cursor: pointer;
  touch-action: pan-y;

  &::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 2px;
    background: var(--deck-track, var(--color-border-hover));
  }

  &::-moz-range-track {
    height: 4px;
    border-radius: 2px;
    background: var(--deck-track, var(--color-border-hover));
  }

  &::-webkit-slider-thumb {
    appearance: none;

    @include thumb(24px, 44px, 90deg);
  }

  &::-moz-range-thumb {
    @include thumb(24px, 44px, 90deg);
  }

  &:focus-visible {
    outline: 2px solid var(--color-border-focus);
    outline-offset: 2px;
    border-radius: var(--radius-sm);
  }

  &:hover::-webkit-slider-thumb {
    transform: none;
  }

  &--vertical {
    --thumb-offset-y: 0px;
    --thumb-offset-x: -16px;

    width: 44px;
    height: auto;
    min-height: 0;
    direction: rtl;
    writing-mode: vertical-lr;
    touch-action: none;

    &::-webkit-slider-runnable-track {
      width: 4px;
      height: 100%;
    }

    &::-moz-range-track {
      width: 4px;
      height: 100%;
    }

    &::-webkit-slider-thumb {
      @include thumb(36px, 20px, 180deg);
    }

    &::-moz-range-thumb {
      @include thumb(36px, 20px, 180deg);
    }
  }

  &--hidden {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
  }
}
</style>
