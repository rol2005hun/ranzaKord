const START_SIZE = 6;
const FINAL_SIZE = 192;

export function drawSoftImage(target: HTMLCanvasElement, image: HTMLImageElement): void {
  let source: CanvasImageSource = image;
  for (let size = START_SIZE; size <= FINAL_SIZE; size *= 2) {
    const canvas = size === FINAL_SIZE ? target : document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, 0, 0, size, size);
    source = canvas;
  }
}
