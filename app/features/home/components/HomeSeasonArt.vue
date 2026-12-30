<script setup lang="ts">
import type { DecorId } from '@/features/theme/types/theme.types';

interface Props {
  decor: DecorId;
}

defineProps<Props>();

const BALL_PATCHES =
  'M9.9 14.9L14.1 14.9L15.5 10.9L12.0 8.4L8.5 10.9zM8.5 3.6L12.0 4.7L15.5 3.6L14.1 1.8L9.9 1.8zM1.6 10.9L2.9 12.7L5.1 9.8L5.1 6.1L2.9 6.8zM14.1 20.8L16.3 21.5L19.7 19.0L19.7 16.8L16.3 17.9zM7.7 21.5L9.9 20.8L7.7 17.9L4.3 16.8L4.3 19.0zM18.9 9.8L21.1 12.7L22.4 10.9L21.1 6.8L18.9 6.1z';
const BALL_SEAMS =
  'M12.0 8.4L12.0 4.7M8.5 10.9L5.1 9.8M14.1 14.9L16.3 17.9M9.9 14.9L7.7 17.9M15.5 10.9L18.9 9.8M8.5 3.6L5.1 6.1M15.5 3.6L18.9 6.1M2.9 12.7L4.3 16.8M14.1 20.8L9.9 20.8M19.7 16.8L21.1 12.7M14.1 1.8L14.2 1.6M9.9 1.8L9.8 1.6M1.6 10.9L1.5 10.9M2.9 6.8L2.8 6.7M16.3 21.5L16.3 21.7M19.7 19.0L19.9 19.1M4.3 19.0L4.1 19.1M7.7 21.5L7.7 21.7M21.1 6.8L21.2 6.7M22.4 10.9L22.5 10.9';

const waveHeights = [
  8, 14, 10, 20, 30, 18, 26, 40, 28, 46, 34, 52, 38, 60, 44, 54, 30, 48, 62, 40, 56, 34, 44, 26, 38,
  50, 32, 22, 36, 18, 28, 14, 20, 10
];
</script>

<template>
  <svg
    class="season-art"
    viewBox="0 0 460 200"
    preserveAspectRatio="xMinYMax slice"
    aria-hidden="true">
    <template v-if="decor === 'christmas'">
      <circle cx="372" cy="52" r="24" fill="#f3ead2" />
      <path d="M0 200q90-66 230-58t230-14v72z" fill="#dfe9ec" />
      <path d="M110 88l26 38h-10l22 34h-76l22-34h-10z" fill="#2f7a57" />
      <path d="M190 45l39 57h-15l33 51h-114l33-51h-15z" fill="#3b9168" />
      <path d="M300 83l23 34h-9l20 31h-68l20-31h-9z" fill="#2f7a57" />
      <circle cx="184" cy="92" r="5" fill="#e0323c" />
      <circle cx="204" cy="118" r="5" fill="#f0b429" />
      <circle cx="172" cy="134" r="5" fill="#e0323c" />
      <circle cx="190" cy="42" r="7" fill="#f0b429" />
      <path d="M60 200q120-40 240-24t160-4v28z" fill="#ffffff" />
      <g fill="#ffffff">
        <circle cx="130" cy="28" r="2.5" />
        <circle cx="250" cy="60" r="3" />
        <circle cx="310" cy="24" r="2.5" />
        <circle cx="430" cy="96" r="3" />
        <circle cx="60" cy="92" r="2.5" />
      </g>
    </template>

    <template v-else-if="decor === 'football'">
      <rect
        v-for="stripe in 5"
        :key="stripe"
        :x="stripe * 92 - 46"
        width="46"
        height="200"
        fill="#1f7a4b" />
      <g fill="none" stroke="#ffffff" stroke-width="3">
        <path d="M230-5v210M465 40h-85v120h85" />
        <circle cx="230" cy="100" r="62" />
      </g>
      <g transform="translate(198 68) scale(2.7)">
        <circle cx="12" cy="12" r="11" fill="#ffffff" />
        <path :d="BALL_PATCHES" fill="#111111" />
        <path :d="BALL_SEAMS" stroke="#111111" stroke-width="0.5" />
        <circle cx="12" cy="12" r="11.2" fill="none" stroke="#111111" stroke-width="0.7" />
      </g>
    </template>

    <template v-else>
      <path d="M120 0h340v200H0z" fill="#0a0a0a" />
      <rect
        v-for="(height, index) in waveHeights"
        :key="index"
        :x="100 + index * 6.2"
        :y="100 - height * 1.25"
        width="3.8"
        :height="height * 2.5"
        fill="#ffde00" />
    </template>
  </svg>
</template>

<style scoped lang="scss">
.season-art {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
