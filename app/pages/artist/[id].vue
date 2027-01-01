<script setup lang="ts">
definePageMeta({
  layout: 'music'
});

const route = useRoute();
const id = computed(() => route.params.id as string);
const isChannel = route.query.channel === '1';
</script>

<template>
  <ArtistPage :key="id" :artist-id="id" :is-channel="isChannel" />
</template>
