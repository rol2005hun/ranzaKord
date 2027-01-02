import type { TooltipPlacement, TooltipPosition } from '@/types/tooltip.types';

const TOOLTIP_GAP = 8;
const VIEWPORT_MARGIN = 8;
const MAX_CUT_LEVELS = 5;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function isValidTooltipPosition(value: string | null | undefined): value is TooltipPosition {
  return value === 'top' || value === 'right' || value === 'bottom' || value === 'left';
}

export function computeTooltipPlacement(
  triggerRect: DOMRect,
  tooltipWidth: number,
  tooltipHeight: number,
  preferred: TooltipPosition
): TooltipPlacement {
  const vw = typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerHeight : 768;

  let position: TooltipPosition = preferred;

  if (
    preferred === 'top' &&
    triggerRect.top - tooltipHeight - TOOLTIP_GAP < VIEWPORT_MARGIN &&
    vh - triggerRect.bottom > triggerRect.top
  ) {
    position = 'bottom';
  } else if (
    preferred === 'bottom' &&
    triggerRect.bottom + tooltipHeight + TOOLTIP_GAP > vh - VIEWPORT_MARGIN &&
    triggerRect.top > vh - triggerRect.bottom
  ) {
    position = 'top';
  } else if (
    preferred === 'left' &&
    triggerRect.left - tooltipWidth - TOOLTIP_GAP < VIEWPORT_MARGIN &&
    vw - triggerRect.right > triggerRect.left
  ) {
    position = 'right';
  } else if (
    preferred === 'right' &&
    triggerRect.right + tooltipWidth + TOOLTIP_GAP > vw - VIEWPORT_MARGIN &&
    triggerRect.left > vw - triggerRect.right
  ) {
    position = 'left';
  }

  const maxX = Math.max(VIEWPORT_MARGIN, vw - tooltipWidth - VIEWPORT_MARGIN);
  const maxY = Math.max(VIEWPORT_MARGIN, vh - tooltipHeight - VIEWPORT_MARGIN);

  if (position === 'top') {
    return {
      position,
      x: clamp(triggerRect.left + triggerRect.width / 2 - tooltipWidth / 2, VIEWPORT_MARGIN, maxX),
      y: Math.max(VIEWPORT_MARGIN, triggerRect.top - tooltipHeight - TOOLTIP_GAP)
    };
  }

  if (position === 'bottom') {
    return {
      position,
      x: clamp(triggerRect.left + triggerRect.width / 2 - tooltipWidth / 2, VIEWPORT_MARGIN, maxX),
      y: Math.min(maxY, triggerRect.bottom + TOOLTIP_GAP)
    };
  }

  if (position === 'left') {
    return {
      position,
      x: Math.max(VIEWPORT_MARGIN, triggerRect.left - tooltipWidth - TOOLTIP_GAP),
      y: clamp(triggerRect.top + triggerRect.height / 2 - tooltipHeight / 2, VIEWPORT_MARGIN, maxY)
    };
  }

  return {
    position,
    x: Math.min(maxX, triggerRect.right + TOOLTIP_GAP),
    y: clamp(triggerRect.top + triggerRect.height / 2 - tooltipHeight / 2, VIEWPORT_MARGIN, maxY)
  };
}

function hasVisibleTextContent(element: Element): boolean {
  for (const node of Array.from(element.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      if ((node.textContent ?? '').trim().length > 0) {
        return true;
      }
      continue;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      continue;
    }

    const child = node as HTMLElement;
    const tag = child.tagName.toLowerCase();

    if (tag === 'svg' || tag === 'img' || tag === 'canvas' || tag === 'picture') {
      continue;
    }

    if (
      child.getAttribute('aria-hidden') === 'true' ||
      child.classList.contains('sr-only') ||
      child.classList.contains('app-sidebar-item__new-badge')
    ) {
      continue;
    }

    if (typeof window !== 'undefined') {
      const style = window.getComputedStyle(child);
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        style.opacity === '0' ||
        style.maxWidth === '0px'
      ) {
        continue;
      }
    }

    if (hasVisibleTextContent(child)) {
      return true;
    }
  }

  return false;
}

export function isIconOnlyControl(element: HTMLElement): boolean {
  if (hasVisibleTextContent(element)) {
    return false;
  }

  return (
    element.querySelector('svg, img, canvas, [class*="icon"]') !== null ||
    element.children.length > 0
  );
}

function isTextCut(element: HTMLElement): boolean {
  const { overflowX, textOverflow, webkitLineClamp } = window.getComputedStyle(element);
  if (overflowX === 'visible') return false;
  if (webkitLineClamp && webkitLineClamp !== 'none') {
    return element.scrollHeight > element.clientHeight + 1;
  }
  return textOverflow === 'ellipsis' && element.scrollWidth > element.clientWidth;
}

export function getCutText(element: HTMLElement): string {
  return isTextCut(element) ? (element.textContent ?? '').replace(/\s+/g, ' ').trim() : '';
}

export function findCutElement(start: Element): HTMLElement | null {
  let current: Element | null = start;
  for (let level = 0; current && level < MAX_CUT_LEVELS; level++) {
    if (current instanceof HTMLElement && getCutText(current)) return current;
    current = current.parentElement;
  }
  return null;
}
