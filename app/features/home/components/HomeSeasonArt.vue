<script setup lang="ts">
import { BALL_PATCHES, BALL_SEAMS } from '@/features/theme/constants/football';

import type { DecorId } from '@/features/theme/types/theme.types';

interface Props {
  decor: DecorId;
}

defineProps<Props>();

const waveHeights = [
  8, 14, 10, 20, 30, 18, 26, 40, 28, 46, 34, 52, 38, 60, 44, 54, 30, 48, 62, 40, 56, 34, 44, 26, 38,
  50, 32, 22, 36, 18, 28, 14, 20, 10
];
</script>

<template>
  <svg
    class="season-art"
    :class="`season-art--${decor}`"
    viewBox="0 0 460 200"
    preserveAspectRatio="xMidYMax slice"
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
      <rect
        v-for="(height, index) in waveHeights"
        :key="index"
        :x="126 + index * 6.2"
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

  &--walker {
    background: #0a0a0a;
    clip-path: polygon(20% 0, 100% 0, 100% 100%, 0 100%);
    transform: scale(1.02);
  }
}

@container page (max-width: 560px) {
  .season-art--walker {
    clip-path: none;
  }
}
</style>
