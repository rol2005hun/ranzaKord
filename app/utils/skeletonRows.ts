const HIDDEN_ROWS = 3;
const MAX_ROWS = 30;

export function findScroller(element: Element): HTMLElement | null {
  let current: Element | null = element;
  while (current) {
    const isScroller = /auto|scroll/.test(getComputedStyle(current).overflowY);
    if (isScroller && current instanceof HTMLElement) return current;
    current = current.parentElement;
  }
  return null;
}

export function getVisibleBottom(element: Element): number {
  const scroller = findScroller(element);
  if (!scroller) return window.innerHeight;
  const { maxHeight, paddingBottom } = getComputedStyle(scroller);
  const height = Math.max(scroller.clientHeight, parseFloat(maxHeight) || 0);
  const bottom = scroller.getBoundingClientRect().top + height - (parseFloat(paddingBottom) || 0);
  return Math.min(bottom, window.innerHeight);
}

export function countFittingRows(space: number, rowHeight: number): number {
  if (space <= 0 || rowHeight <= 0) return HIDDEN_ROWS;
  return Math.min(MAX_ROWS, Math.max(1, Math.floor(space / rowHeight)));
}
