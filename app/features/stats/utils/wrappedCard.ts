import type { WrappedCardColumn, WrappedCardContent } from '../types/stats.types';

const WIDTH = 1080;
const PADDING = 72;
const GAP = 24;
const IMAGE_RADIUS = 28;
const LINE_HEIGHT = 54;
const TITLE_BASELINE = 122;
const IMAGES_TOP = 172;
const BACKGROUND = '#ffffff';
const FOREGROUND = '#111111';
const PLACEHOLDER = '#e5e5e5';
const FILE_NAME = 'ranzakord-wrapped.png';

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = useApiUrl(`/api/proxy-image?url=${encodeURIComponent(url)}`);
  });
}

function fitText(context: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (context.measureText(text).width <= maxWidth) return text;
  let end = text.length;
  while (end > 0 && context.measureText(`${text.slice(0, end).trimEnd()}…`).width > maxWidth) {
    end -= 1;
  }
  return `${text.slice(0, end).trimEnd()}…`;
}

function drawCover(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement | null,
  x: number,
  y: number,
  size: number
): void {
  context.save();
  context.beginPath();
  context.roundRect(x, y, size, size, IMAGE_RADIUS);
  context.clip();
  context.fillStyle = PLACEHOLDER;
  context.fillRect(x, y, size, size);
  if (image) {
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    context.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      x,
      y,
      size,
      size
    );
  }
  context.restore();
}

function drawColumn(
  context: CanvasRenderingContext2D,
  column: WrappedCardColumn,
  font: string,
  x: number,
  y: number,
  width: number
): void {
  context.font = `700 36px ${font}`;
  context.fillText(column.heading, x, y);
  context.font = `400 36px ${font}`;
  column.items.forEach((item, index) =>
    context.fillText(fitText(context, item, width), x, y + LINE_HEIGHT * (index + 1))
  );
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Empty image'))), 'image/png')
  );
}

export async function saveWrappedCard(content: WrappedCardContent): Promise<void> {
  const images = await Promise.all(content.imageUrls.map(loadImage));
  const size = (WIDTH - PADDING * 2 - GAP) / 2;
  const rows = Math.ceil(images.length / 2);
  const columnsTop = IMAGES_TOP + rows * (size + GAP) + LINE_HEIGHT;
  const lineCount = Math.max(...content.columns.map((column) => column.items.length));
  const height = columnsTop + lineCount * LINE_HEIGHT + PADDING;

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');

  const font = getComputedStyle(document.body).fontFamily;
  context.fillStyle = BACKGROUND;
  context.fillRect(0, 0, WIDTH, height);

  images.forEach((image, index) =>
    drawCover(
      context,
      image,
      PADDING + (index % 2) * (size + GAP),
      IMAGES_TOP + Math.floor(index / 2) * (size + GAP),
      size
    )
  );

  context.fillStyle = FOREGROUND;
  context.font = `700 44px ${font}`;
  context.fillText(content.title, PADDING, TITLE_BASELINE);
  context.font = `400 44px ${font}`;
  context.textAlign = 'right';
  context.fillText(content.total, WIDTH - PADDING, TITLE_BASELINE);
  context.textAlign = 'left';

  content.columns.forEach((column, index) =>
    drawColumn(context, column, font, PADDING + index * (size + GAP), columnsTop, size)
  );

  const url = URL.createObjectURL(await toBlob(canvas));
  const link = document.createElement('a');
  link.href = url;
  link.download = FILE_NAME;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
