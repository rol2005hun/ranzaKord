<script setup lang="ts">
definePageMeta({
  layout: 'music'
});

const { t } = useI18n({ useScope: 'global' });
useHead({ title: () => t('library.title') });
</script>

<template>
  <LibraryView />
</template>
