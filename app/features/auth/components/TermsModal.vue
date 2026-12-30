<script setup lang="ts">
interface Props {
  modelValue: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  accept: [];
}>();

const SECTIONS = ['intro', 'usage', 'privacy', 'disclaimer'];

function accept(): void {
  emit('accept');
  emit('update:modelValue', false);
}
</script>

<template>
  <AppModal
    :model-value="modelValue"
    :title="$t('auth.login.termsModalTitle')"
    @update:model-value="emit('update:modelValue', $event)">
    <div class="terms-modal">
      <section v-for="section in SECTIONS" :key="section" class="terms-modal__section">
        <h3 class="terms-modal__title">{{ $t(`auth.login.terms.${section}Title`) }}</h3>
        <p class="terms-modal__text">{{ $t(`auth.login.terms.${section}Text`) }}</p>
      </section>
      <p class="terms-modal__text">{{ $t('auth.login.terms.placeholder') }}</p>
    </div>
    <template #footer>
      <AppButton class="terms-modal__accept" @click="accept">
        {{ $t('auth.login.termsAccept') }}
      </AppButton>
    </template>
  </AppModal>
</template>

<style lang="scss" scoped>
.terms-modal {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  line-height: 1.6;

  &__title {
    margin: 0 0 var(--space-1);
    font-size: var(--text-base);
    font-weight: var(--font-weight-semibold);
  }

  &__text {
    margin: 0;
    color: var(--color-text-secondary);
  }
}
</style>
