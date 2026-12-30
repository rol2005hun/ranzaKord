<script setup lang="ts">
import type { Snowflake } from '@/features/theme/types/theme.types';

const canvasRef = ref<HTMLCanvasElement | null>(null);
let animationFrameId: number | null = null;
const snowflakes: Snowflake[] = [];
const SNOWFLAKE_COUNT = 45;
const BASE_FRAME_MS = 1000 / 60;
const MAX_FRAME_STEP = 3;
let lastFrameAt = 0;

const themeStore = useThemeStore();
const snowColor = computed(() => (themeStore.themeId === 'light' ? '143 176 201' : '255 255 255'));

function createSnowflake(width: number, height: number, initialY = false): Snowflake {
  return {
    x: Math.random() * width,
    y: initialY ? Math.random() * height : -10,
    radius: Math.random() * 2.2 + 1.2,
    speedY: Math.random() * 0.9 + 0.5,
    speedX: Math.random() * 0.5 - 0.25,
    opacity: Math.random() * 0.35 + 0.15,
    phase: Math.random() * Math.PI * 2,
    phaseSpeed: Math.random() * 0.02 + 0.01
  };
}

function resizeCanvas(canvas: HTMLCanvasElement) {
  const pixelRatio = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * pixelRatio);
  canvas.height = Math.round(window.innerHeight * pixelRatio);
  canvas.getContext('2d')?.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function handleResize() {
  const canvas = canvasRef.value;
  if (!canvas) return;
  resizeCanvas(canvas);
}

function updateAndDraw(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frameStep: number
) {
  ctx.clearRect(0, 0, width, height);

  for (let i = 0; i < snowflakes.length; i++) {
    const flake = snowflakes[i];
    if (!flake) continue;

    flake.phase += flake.phaseSpeed * frameStep;
    flake.y += flake.speedY * frameStep;
    flake.x += (flake.speedX + Math.sin(flake.phase) * 0.4) * frameStep;

    if (flake.y > height + 10) {
      snowflakes[i] = createSnowflake(width, height, false);
      continue;
    }

    if (flake.x > width + 10) {
      flake.x = -10;
    } else if (flake.x < -10) {
      flake.x = width + 10;
    }

    ctx.beginPath();
    ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgb(${snowColor.value} / ${flake.opacity})`;
    ctx.fill();
  }
}

function animate(now: number) {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const frameStep = lastFrameAt ? (now - lastFrameAt) / BASE_FRAME_MS : 1;
    updateAndDraw(ctx, window.innerWidth, window.innerHeight, Math.min(frameStep, MAX_FRAME_STEP));
  }
  lastFrameAt = now;
  animationFrameId = requestAnimationFrame(animate);
}

onMounted(() => {
  const canvas = canvasRef.value;
  if (!canvas) return;

  resizeCanvas(canvas);
  window.addEventListener('resize', handleResize, { passive: true });

  for (let i = 0; i < SNOWFLAKE_COUNT; i++) {
    snowflakes.push(createSnowflake(window.innerWidth, window.innerHeight, true));
  }

  animationFrameId = requestAnimationFrame(animate);
});

onBeforeUnmount(() => {
  if (animationFrameId !== null) {
    cancelAnimationFrame(animationFrameId);
  }
  window.removeEventListener('resize', handleResize);
});
</script>

<template>
  <canvas ref="canvasRef" class="snow-effect" aria-hidden="true" />
</template>

<style scoped lang="scss">
.snow-effect {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  z-index: 999;

  @media (prefers-reduced-motion: reduce) {
    display: none;
  }
}
</style>
