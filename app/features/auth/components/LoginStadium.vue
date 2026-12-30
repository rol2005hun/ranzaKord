<script setup lang="ts">
import { STADIUM_PLAYERS } from '../constants/stadium';
import { BALL_PATCHES, BALL_SEAMS } from '@/features/theme/constants/football';
</script>

<template>
  <svg
    class="login-stadium"
    viewBox="0 0 1280 720"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true">
    <defs>
      <pattern id="stadium-crowd" width="48" height="24" patternUnits="userSpaceOnUse">
        <rect width="48" height="24" fill="#16211c" />
        <path d="M0 12h48M0 24h48" stroke="#0d1511" stroke-width="2" />
        <circle cx="6" cy="6" r="3.2" fill="#d9c7b0" />
        <circle cx="18" cy="6" r="3.2" fill="#2f8f5c" />
        <circle cx="30" cy="6" r="3.2" fill="#a8adb0" />
        <circle cx="42" cy="6" r="3.2" fill="#b5333c" />
        <circle cx="12" cy="18" r="3.2" fill="#8a9a92" />
        <circle cx="24" cy="18" r="3.2" fill="#e4e4e0" />
        <circle cx="36" cy="18" r="3.2" fill="#2f8f5c" />
      </pattern>
      <pattern id="stadium-grass" x="60" width="116" height="720" patternUnits="userSpaceOnUse">
        <rect width="58" height="720" fill="#1a6b41" />
        <rect x="58" width="58" height="720" fill="#1f7a4b" />
      </pattern>
    </defs>

    <rect width="1280" height="720" fill="url(#stadium-crowd)" />
    <rect x="24" y="44" width="1232" height="632" rx="28" fill="#0d1511" />
    <rect x="32" y="52" width="1216" height="616" rx="22" fill="url(#stadium-grass)" />

    <g fill="none" stroke="#ffffff" stroke-width="3">
      <rect x="60" y="80" width="1160" height="560" />
      <path d="M640 80v560" />
      <circle cx="640" cy="360" r="82" />
      <path d="M60 209h148v302H60M60 291h49v138H60M1220 209h-148v302h148M1220 291h-49v138h49" />
      <path d="M208 303a82 82 0 0 1 0 114M1072 303a82 82 0 0 0 0 114" />
      <path
        d="M60 91a11 11 0 0 0 11-11M1209 80a11 11 0 0 0 11 11M71 640a11 11 0 0 0-11-11M1220 629a11 11 0 0 0-11 11" />
      <path d="M60 327H40v66h20M1220 327h20v66h-20" />
    </g>
    <g fill="#ffffff">
      <circle cx="640" cy="360" r="4" />
      <circle cx="158" cy="360" r="4" />
      <circle cx="1122" cy="360" r="4" />
    </g>

    <g
      v-for="player in STADIUM_PLAYERS"
      :key="player.id"
      :transform="`translate(${player.x} ${player.y})`">
      <g class="login-stadium__player" :style="{ animationDelay: player.delay }">
        <g :transform="player.isMirrored ? 'scale(-1 1)' : undefined">
          <ellipse cx="2" cy="6" rx="15" ry="19" fill="#0d1511" opacity="0.3" />
          <path d="M-3-6h15M-3 6h-10" stroke="#e8e8e4" stroke-width="6" stroke-linecap="round" />
          <path
            d="M-1-15l10-3M-1 15l-10 3"
            stroke="#c98f68"
            stroke-width="5"
            stroke-linecap="round" />
          <rect x="-7" y="-17" width="14" height="34" rx="7" :fill="player.shirt" />
          <circle cx="2.5" r="6.5" fill="#c98f68" />
          <path d="M3-6.5a6.5 6.5 0 1 0 0 13z" fill="#2b1a10" />
        </g>
      </g>
    </g>

    <g class="login-stadium__ball">
      <g transform="translate(-10 -10) scale(0.84)">
        <circle cx="12" cy="12" r="11" fill="#ffffff" />
        <path :d="BALL_PATCHES" fill="#111111" />
        <path :d="BALL_SEAMS" stroke="#111111" stroke-width="0.8" />
      </g>
    </g>
  </svg>
</template>

<style scoped lang="scss">
.login-stadium {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;

  &__player {
    animation: stadium-run 6s ease-in-out infinite alternate;
  }

  &__ball {
    transform: translate(580px, 206px);
    animation: stadium-pass 14s ease-in-out infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    &__player,
    &__ball {
      animation: none;
    }
  }
}

@keyframes stadium-run {
  from {
    transform: translate(-7px, 5px);
  }
  50% {
    transform: translate(6px, -8px);
  }
  to {
    transform: translate(9px, 7px);
  }
}

@keyframes stadium-pass {
  0%,
  12%,
  100% {
    transform: translate(580px, 206px);
  }
  20%,
  32% {
    transform: translate(450px, 254px);
  }
  40%,
  52% {
    transform: translate(290px, 214px);
  }
  62%,
  72% {
    transform: translate(830px, 254px);
  }
  80%,
  90% {
    transform: translate(990px, 214px);
  }
}
</style>
