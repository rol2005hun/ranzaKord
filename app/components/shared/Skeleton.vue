<script setup lang="ts">
interface Props {
  width?: string;
  height?: string;
  borderRadius?: string;
  circle?: boolean;
}

withDefaults(defineProps<Props>(), {
  width: '100%',
  height: '100%',
  borderRadius: 'var(--radius-md)',
  circle: false
});
</script>

<template>
  <div
    class="app-skeleton"
    :class="{ 'app-skeleton--circle': circle }"
    :style="{ width, height, borderRadius: circle ? '50%' : borderRadius }"></div>
</template>
