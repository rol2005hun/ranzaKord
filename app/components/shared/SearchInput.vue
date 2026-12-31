<script setup lang="ts">
interface Props {
  modelValue: string;
  id?: string;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  loading?: boolean;
  autocomplete?: string;
}

const props = withDefaults(defineProps<Props>(), {
  id: undefined,
  placeholder: '',
  ariaLabel: undefined,
  disabled: false,
  loading: false,
  autocomplete: 'off'
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
  clear: [];
  focus: [event: FocusEvent];
  blur: [event: FocusEvent];
  keydown: [event: KeyboardEvent];
}>();

const inputRef = ref<HTMLInputElement | null>(null);

function onInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  emit('update:modelValue', target.value);
}

function onClear(): void {
  emit('update:modelValue', '');
  emit('clear');
  inputRef.value?.focus();
}

function onFocus(event: FocusEvent): void {
  emit('focus', event);
}

function onBlur(event: FocusEvent): void {
  emit('blur', event);
}

function onKeyDown(event: KeyboardEvent): void {
  emit('keydown', event);
}

function focus(): void {
  inputRef.value?.focus();
}

function blur(): void {
  inputRef.value?.blur();
}

defineExpose({ focus, blur });
</script>

<template>
  <div
    class="app-search-input"
    :class="{
      'app-search-input--disabled': props.disabled,
      'app-search-input--has-clear': Boolean(props.modelValue && !props.disabled)
    }">
    <AppIcon
      v-if="props.loading"
      name="ph:spinner-gap"
      class="app-search-input__icon app-search-input__icon--spin" />
    <AppIcon v-else name="ph:magnifying-glass" class="app-search-input__icon" />

    <input
      :id="props.id"
      ref="inputRef"
      class="app-search-input__field"
      type="search"
      :value="props.modelValue"
      :disabled="props.disabled"
      :placeholder="props.placeholder"
      :aria-label="props.ariaLabel || props.placeholder"
      :autocomplete="props.autocomplete"
      @input="onInput"
      @focus="onFocus"
      @blur="onBlur"
      @keydown="onKeyDown" />

    <button
      v-if="props.modelValue && !props.disabled"
      type="button"
      class="app-search-input__clear"
      :aria-label="$t('search.clear')"
      :data-tooltip="$t('search.clear')"
      @click="onClear">
      <AppIcon name="ph:x" />
    </button>

    <slot />
  </div>
</template>

<style scoped lang="scss">
.app-search-input {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;

  &--disabled {
    opacity: 0.45;
    pointer-events: none;

    .app-search-input__field {
      cursor: not-allowed;
    }
  }

  &--has-clear &__field {
    padding-right: 2.75rem;
  }

  &__icon {
    position: absolute;
    left: var(--space-4);
    color: var(--color-text-secondary);
    font-size: var(--text-lg);
    pointer-events: none;
    z-index: 2;

    &--spin {
      animation: app-search-input-spin 1s linear infinite;
    }
  }

  &__field {
    width: 100%;
    padding: var(--space-3) var(--space-4) var(--space-3)
      calc(var(--space-4) + 1.5rem + var(--space-2));
    background: var(--card-surface, color-mix(in srgb, var(--color-surface) 90%, transparent));
    border: 1px solid var(--color-border);
    border-radius: var(--radius-full);
    color: var(--color-text-primary);
    font-size: var(--text-base);
    font-family: var(--font-sans);
    outline: none;
    position: relative;
    z-index: 1;
    transition:
      border-color var(--transition-fast),
      box-shadow var(--transition-fast),
      background-color var(--transition-fast);

    &::placeholder {
      color: var(--color-text-secondary);
    }

    &:focus {
      border-color: var(--color-border-focus);
      box-shadow: var(--field-focus-shadow, 0 0 0 3px var(--color-ring));
      background: var(--color-surface);
    }

    &::-webkit-search-cancel-button {
      display: none;
    }
  }

  &__clear {
    position: absolute;
    right: var(--space-3);
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: none;
    background: var(--color-surface-hover);
    color: var(--color-text-secondary);
    cursor: pointer;
    border-radius: var(--radius-full);
    font-size: var(--text-sm);
    z-index: 2;
    transition:
      color var(--transition-fast),
      background-color var(--transition-fast);

    &:hover {
      color: var(--color-text-primary);
      background: var(--color-surface-raised);
    }
  }
}

@keyframes app-search-input-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
