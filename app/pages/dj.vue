<script setup lang="ts">
definePageMeta({
  layout: 'music'
});

const { t } = useI18n({ useScope: 'global' });
useHead({ title: () => t('dj.title') });
</script>

<template>
  <ClientOnly>
    <DjView />
  </ClientOnly>
</template>
