import type { BeatGrid, WaveColors, Waveform } from '../types/dj.types';

const BEAT_WIDTH = 64;
const BAR_STEP = 4;
const BAR_WIDTH = 2.6;

function getPeak(levels: Uint8Array, start: number, end: number): number {
  let peak = 0;
  for (let index = Math.max(0, Math.floor(start)); index < end && index < levels.length; index++) {
    peak = Math.max(peak, levels[index]!);
  }
  return peak / 255;
}

export function drawWave(
  canvas: HTMLCanvasElement,
  waveform: Waveform | null,
  grid: BeatGrid | null,
  position: number,
  duration: number,
  colors: WaveColors
): void {
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
  if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
  const context = canvas.getContext('2d');
  if (!context) return;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  if (!waveform || !grid) return;

  const secondsPerPixel = 60 / grid.bpm / BEAT_WIDTH;
  const left = position - (width / 2) * secondsPerPixel;
  const toX = (time: number): number => (time - left) / secondsPerPixel;

  context.fillStyle = colors.grid;
  const beat = 60 / grid.bpm;
  const firstVisible = Math.max(0, Math.ceil((left - grid.firstBeat) / beat));
  for (let index = firstVisible; ; index++) {
    const time = grid.firstBeat + index * beat;
    const x = toX(time);
    if (x > width || time > duration) break;
    context.fillRect(x, 0, 1, height);
  }

  const barSeconds = BAR_STEP * secondsPerPixel;
  const firstBar = Math.max(0, Math.floor(left / barSeconds));
  const bars = Math.ceil(width / BAR_STEP) + 2;
  const middle = height / 2;
  for (const [levels, color, scale] of [
    [waveform.full, colors.wave, 0.94],
    [waveform.high, colors.detail, 0.5]
  ] as const) {
    context.fillStyle = color;
    for (let index = firstBar; index < firstBar + bars; index++) {
      const time = index * barSeconds;
      if (time > duration) break;
      const peak = getPeak(levels, time * waveform.rate, (time + barSeconds) * waveform.rate);
      const size = Math.max(1, peak * scale * height);
      context.fillRect(toX(time), middle - size / 2, BAR_WIDTH, size);
    }
  }
}
