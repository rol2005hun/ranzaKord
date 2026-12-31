const NEUTRAL_SHIFT = '#800080';

export function createLensMap(width: number, height: number, depth: number): string {
  const radius = Math.min(width, height) / 2;
  const innerRadius = Math.max(0, radius - depth);
  const frame = `width='${width}' height='${height}'`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' ${frame}><defs><linearGradient id='x'><stop stop-color='#f00'/><stop offset='1' stop-color='#000'/></linearGradient><linearGradient id='y' x2='0' y2='1'><stop stop-color='#00f'/><stop offset='1' stop-color='#000'/></linearGradient></defs><rect ${frame} fill='${NEUTRAL_SHIFT}'/><rect ${frame} rx='${radius}' fill='#000'/><rect ${frame} rx='${radius}' fill='url(#x)'/><rect ${frame} rx='${radius}' fill='url(#y)' style='mix-blend-mode:screen'/><rect x='${depth}' y='${depth}' width='${width - depth * 2}' height='${height - depth * 2}' rx='${innerRadius}' fill='${NEUTRAL_SHIFT}' style='filter:blur(${depth * 0.7}px)'/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function supportsLens(userAgent: string, processorCount: number): boolean {
  return /Chrome\/\d/.test(userAgent) && processorCount > 4;
}
