const MAX_PIXEL_RATIO = 1.5;
const FRAME_INTERVAL_MS = 1000 / 30;
const FRAME_TOLERANCE_MS = 4;

export function getCanvasPixelRatio(): number {
  return Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
}

export function createFrameLimiter(): (now: number) => boolean {
  let lastFrameAt = Number.NEGATIVE_INFINITY;

  return (now) => {
    if (now - lastFrameAt < FRAME_INTERVAL_MS - FRAME_TOLERANCE_MS) return false;
    lastFrameAt = now;
    return true;
  };
}
