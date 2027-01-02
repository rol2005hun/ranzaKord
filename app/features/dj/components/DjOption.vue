<script setup lang="ts">
interface Props {
  label: string;
}

defineProps<Props>();
const isOn = defineModel<boolean>({ required: true });

const labelId = useId();
provide('settingsItemTitleId', labelId);
</script>

<template>
  <div class="dj-option">
    <span :id="labelId">{{ label }}</span>
    <AppToggle v-model="isOn" />
  </div>
</template>

<style scoped lang="scss">
.dj-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-top: var(--space-2);
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}
</style>
