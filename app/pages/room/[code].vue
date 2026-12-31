<script setup lang="ts">
definePageMeta({
  layout: 'auth'
});

const route = useRoute();
const code = computed(() => String(route.params.code ?? ''));
</script>

<template>
  <RoomInvite :code="code" />
</template>
