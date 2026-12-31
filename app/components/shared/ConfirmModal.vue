<script setup lang="ts">
interface Props {
  modelValue: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  imageUrl?: string;
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), { imageUrl: undefined, loading: false });

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  confirm: [];
}>();
</script>

<template>
  <AppModal
    :model-value="props.modelValue"
    :title="props.title"
    :persistent="props.loading"
    @update:model-value="emit('update:modelValue', $event)">
    <div class="confirm-modal">
      <img v-if="props.imageUrl" :src="props.imageUrl" alt="" class="confirm-modal__image" />
      <p class="confirm-modal__text">{{ props.text }}</p>
    </div>
    <template #footer>
      <AppButton
        variant="ghost"
        :disabled="props.loading"
        @click="emit('update:modelValue', false)">
        {{ $t('core.actions.cancel') }}
      </AppButton>
      <AppButton
        class="confirm-modal__confirm"
        variant="danger"
        :loading="props.loading"
        @click="emit('confirm')">
        {{ props.confirmLabel }}
      </AppButton>
    </template>
  </AppModal>
</template>

<style scoped lang="scss">
.confirm-modal {
  display: flex;
  align-items: center;
  gap: var(--space-4);

  &__image {
    flex-shrink: 0;
    width: 64px;
    height: 64px;
    border-radius: var(--radius-md);
    object-fit: cover;
  }

  &__text {
    margin: 0;
    color: var(--color-text-primary);
    line-height: var(--leading-normal);
  }
}
</style>
