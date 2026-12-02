<script setup lang="ts">
definePageMeta({
  layout: 'music',
  middleware: [
    function () {
      const authStore = useAuthStore();
      if (!authStore.isDeveloper && !isWrappedSeason()) {
        return navigateTo('/');
      }
    }
  ]
});

useHead({
  title: 'ranzaKord Wrapped'
});
</script>

<template>
  <StatsDashboard />
</template>
