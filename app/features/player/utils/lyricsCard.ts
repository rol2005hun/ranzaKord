import { drawSoftImage } from '@/features/theme/utils/softImage';
import { fitText, loadProxiedImage } from '@/utils/imageCard';
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { LyricsCardContent } from '../types/sidebar.types';

const WIDTH = 1080;
const HEIGHT = 1920;
const PADDING = 96;
const COVER_SIZE = 168;
const COVER_RADIUS = 28;
const MAX_TEXT_HEIGHT = 1180;
const FONT_SIZES = [92, 82, 72, 64, 56, 48];
const LINE_RATIO = 1.22;
const VERSE_GAP_RATIO = 0.45;
const FALLBACK_COLORS = ['#2f6fb5', '#7a4bb0', '#b9583f'];

export function wrapText(text: string, fits: (candidate: string) => boolean): string[] {
  const rows: string[] = [];
  let row = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = row ? `${row} ${word}` : word;
    if (!row || fits(candidate)) {
      row = candidate;
      continue;
    }
    rows.push(row);
    row = word;
  }
  return row ? [...rows, row] : rows;
}

function drawBackground(context: CanvasRenderingContext2D, image: HTMLImageElement | null): void {
  if (image) {
    const soft = document.createElement('canvas');
    drawSoftImage(soft, image);
    context.imageSmoothingQuality = 'high';
    context.drawImage(soft, -HEIGHT * 0.32, -HEIGHT * 0.1, HEIGHT * 1.2, HEIGHT * 1.2);
  } else {
    const gradient = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
    FALLBACK_COLORS.forEach((color, index) =>
      gradient.addColorStop(index / (FALLBACK_COLORS.length - 1), color)
    );
    context.fillStyle = gradient;
    context.fillRect(0, 0, WIDTH, HEIGHT);
  }
  context.fillStyle = 'rgb(8 9 12 / 0.52)';
  context.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawCover(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement | null,
  y: number
): void {
  context.save();
  context.beginPath();
  context.roundRect(PADDING, y, COVER_SIZE, COVER_SIZE, COVER_RADIUS);
  context.clip();
  context.fillStyle = 'rgb(255 255 255 / 0.2)';
  context.fillRect(PADDING, y, COVER_SIZE, COVER_SIZE);
  if (image) {
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    context.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      PADDING,
      y,
      COVER_SIZE,
      COVER_SIZE
    );
  }
  context.restore();
}

export async function drawLyricsCard(
  canvas: HTMLCanvasElement,
  { lines, title, artist, thumbnailUrl, brand }: LyricsCardContent
): Promise<void> {
  const url = resizeImageUrl(thumbnailUrl, IMAGE_SIZE.card);
  const image = url ? await loadProxiedImage(url) : null;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  const font = getComputedStyle(document.body).fontFamily;
  await document.fonts.load(`700 92px ${font}`).catch(() => []);

  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  drawBackground(context, image);

  const maxWidth = WIDTH - PADDING * 2;
  let size = FONT_SIZES[0] ?? 48;
  let verses: string[][] = [];
  let height = 0;
  for (size of FONT_SIZES) {
    context.font = `700 ${size}px ${font}`;
    verses = lines.map((line) =>
      wrapText(line, (candidate) => context.measureText(candidate).width <= maxWidth)
    );
    const rowCount = verses.reduce((total, rows) => total + rows.length, 0);
    height = rowCount * size * LINE_RATIO + Math.max(0, verses.length - 1) * size * VERSE_GAP_RATIO;
    if (height <= MAX_TEXT_HEIGHT) break;
  }

  const blockHeight = COVER_SIZE + PADDING + height;
  const top = Math.max(PADDING, (HEIGHT - blockHeight) / 2);
  drawCover(context, image, top);

  context.fillStyle = '#ffffff';
  const textLeft = PADDING + COVER_SIZE + 36;
  context.font = `700 46px ${font}`;
  context.fillText(fitText(context, title, WIDTH - PADDING - textLeft), textLeft, top + 76);
  context.font = `400 40px ${font}`;
  context.fillStyle = 'rgb(255 255 255 / 0.78)';
  context.fillText(fitText(context, artist, WIDTH - PADDING - textLeft), textLeft, top + 132);

  context.fillStyle = '#ffffff';
  context.font = `700 ${size}px ${font}`;
  let y = top + COVER_SIZE + PADDING + size;
  for (const rows of verses) {
    for (const row of rows) {
      context.fillText(fitText(context, row, maxWidth), PADDING, y);
      y += size * LINE_RATIO;
    }
    y += size * VERSE_GAP_RATIO;
  }

  context.fillStyle = 'rgb(255 255 255 / 0.78)';
  context.font = `600 38px ${font}`;
  context.fillText(brand, PADDING, HEIGHT - PADDING);
}
