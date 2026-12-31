<script setup lang="ts">
definePageMeta({
  layout: 'music'
});

const { t } = useI18n({ useScope: 'global' });
useHead({ title: () => t('offline.title') });
</script>

<template>
  <OfflineView />
</template>
