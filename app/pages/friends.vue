<script setup lang="ts">
definePageMeta({
  layout: 'music'
});

const { t } = useI18n({ useScope: 'global' });
useHead({ title: () => t('friends.title') });
</script>

<template>
  <div class="friends-page">
    <h1 class="friends-page__title">{{ $t('friends.title') }}</h1>
    <FriendsPanel />
  </div>
</template>

<style scoped lang="scss">
.friends-page {
  --friends-panel-padding: 0;

  padding: var(--page-padding);

  &__title {
    margin-bottom: var(--space-5);
    font-size: var(--text-page);
    line-height: 1.1;
  }
}
</style>
