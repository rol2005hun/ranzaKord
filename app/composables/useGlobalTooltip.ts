import {
  computeTooltipPlacement,
  findCutElement,
  getCutText,
  isIconOnlyControl,
  isValidTooltipPosition
} from '@/utils/tooltip';

import type {
  GlobalTooltipState,
  TooltipPosition,
  UseGlobalTooltipReturn
} from '@/types/tooltip.types';

const TARGET_SELECTOR =
  '[data-tooltip], button[title], a[title], [role="button"][title], button[aria-label], a[aria-label], [role="button"][aria-label]';

const state = ref<GlobalTooltipState>({
  visible: false,
  positioned: false,
  text: '',
  x: 0,
  y: 0,
  position: 'top'
});

let activeElement: HTMLElement | null = null;
let isTouchInteraction = false;
let listenerCount = 0;
let attributeObserver: MutationObserver | null = null;

function extractTooltipText(element: HTMLElement): string {
  if (element.hasAttribute('title')) {
    const rawTitle = (element.getAttribute('title') ?? '').trim();
    element.removeAttribute('title');
    if (rawTitle) {
      element.setAttribute('data-tooltip', rawTitle);
    }
  }

  if (element.hasAttribute('data-tooltip')) {
    return (element.getAttribute('data-tooltip') ?? '').trim();
  }

  const ariaLabel = (element.getAttribute('aria-label') ?? '').trim();
  if (ariaLabel && isIconOnlyControl(element)) {
    return ariaLabel;
  }

  return getCutText(element);
}

function extractPreferredPosition(element: HTMLElement): TooltipPosition {
  const rawPosition = element.getAttribute('data-tooltip-position');
  if (isValidTooltipPosition(rawPosition)) {
    return rawPosition;
  }
  return 'top';
}

function disconnectObserver(): void {
  if (attributeObserver) {
    attributeObserver.disconnect();
    attributeObserver = null;
  }
}

function hide(): void {
  activeElement = null;
  disconnectObserver();
  if (state.value.visible) {
    state.value = {
      ...state.value,
      visible: false,
      positioned: false
    };
  }
}

function updatePlacement(tooltipWidth: number, tooltipHeight: number): void {
  if (!activeElement || !activeElement.isConnected) {
    hide();
    return;
  }

  const preferred = extractPreferredPosition(activeElement);
  const triggerRect = activeElement.getBoundingClientRect();
  const placement = computeTooltipPlacement(triggerRect, tooltipWidth, tooltipHeight, preferred);

  state.value = {
    ...state.value,
    x: placement.x,
    y: placement.y,
    position: placement.position,
    positioned: true
  };
}

function refreshActiveElement(): void {
  if (!activeElement || !activeElement.isConnected) {
    hide();
    return;
  }

  const nextText = extractTooltipText(activeElement);
  if (!nextText) {
    hide();
    return;
  }

  if (nextText !== state.value.text) {
    state.value = {
      ...state.value,
      text: nextText,
      positioned: false
    };
  }
}

function activateTarget(element: HTMLElement): void {
  const text = extractTooltipText(element);
  if (!text) {
    hide();
    return;
  }

  if (activeElement === element && state.value.visible && state.value.text === text) {
    return;
  }

  activeElement = element;
  disconnectObserver();

  if (typeof MutationObserver !== 'undefined') {
    attributeObserver = new MutationObserver(() => {
      refreshActiveElement();
    });
    attributeObserver.observe(element, {
      attributes: true,
      attributeFilter: ['data-tooltip', 'aria-label', 'title']
    });
  }

  const preferred = extractPreferredPosition(element);
  const triggerRect = element.getBoundingClientRect();
  const initialPlacement = computeTooltipPlacement(triggerRect, 80, 28, preferred);

  state.value = {
    visible: true,
    positioned: false,
    text,
    x: initialPlacement.x,
    y: initialPlacement.y,
    position: initialPlacement.position
  };
}

function resolveCandidate(eventTarget: EventTarget | null): HTMLElement | null {
  if (!(eventTarget instanceof Element)) {
    return null;
  }

  if (eventTarget.closest('[data-has-app-tooltip]')) {
    return null;
  }

  return findLabeledElement(eventTarget) ?? findCutElement(eventTarget);
}

function findLabeledElement(eventTarget: Element): HTMLElement | null {
  let current: Element | null = eventTarget;
  while (current) {
    const match: Element | null = current.closest(TARGET_SELECTOR);
    if (!match || !(match instanceof HTMLElement)) {
      return null;
    }

    if (match.closest('[data-has-app-tooltip]')) {
      return null;
    }

    const text = extractTooltipText(match);
    if (text) {
      return match;
    }

    current = match.parentElement;
  }

  return null;
}

function onPointerDown(event: PointerEvent): void {
  isTouchInteraction = event.pointerType === 'touch';
  if (isTouchInteraction) {
    hide();
  }
}

function onPointerMove(event: PointerEvent): void {
  if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
    isTouchInteraction = false;
  }
}

function onMouseOver(event: MouseEvent): void {
  if (isTouchInteraction) return;
  const candidate = resolveCandidate(event.target);
  if (!candidate) {
    if (activeElement) {
      hide();
    }
    return;
  }
  activateTarget(candidate);
}

function onMouseOut(event: MouseEvent): void {
  if (!activeElement) return;
  const related = event.relatedTarget;
  if (related instanceof Node && activeElement.contains(related)) {
    return;
  }
  const nextCandidate = resolveCandidate(related);
  if (nextCandidate) {
    activateTarget(nextCandidate);
    return;
  }
  hide();
}

function onFocusIn(event: FocusEvent): void {
  if (isTouchInteraction) return;
  const { target } = event;
  if (!(target instanceof Element) || !target.matches(':focus-visible')) return;
  const candidate = resolveCandidate(target);
  if (candidate) {
    activateTarget(candidate);
  }
}

function onFocusOut(): void {
  hide();
}

function onClick(): void {
  if (!activeElement) return;
  requestAnimationFrame(() => {
    refreshActiveElement();
  });
}

function onScrollOrResize(): void {
  if (state.value.visible) {
    hide();
  }
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && state.value.visible) {
    hide();
  }
}

export function useGlobalTooltip(): UseGlobalTooltipReturn {
  function bindListeners(): void {
    if (typeof document === 'undefined') return;
    listenerCount += 1;
    if (listenerCount > 1) return;

    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseover', onMouseOver, { passive: true });
    document.addEventListener('mouseout', onMouseOut, { passive: true });
    document.addEventListener('focusin', onFocusIn, { passive: true });
    document.addEventListener('focusout', onFocusOut, { passive: true });
    document.addEventListener('click', onClick, { passive: true });
    document.addEventListener('scroll', onScrollOrResize, { capture: true, passive: true });
    document.addEventListener('keydown', onKeyDown, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    window.addEventListener('blur', hide, { passive: true });
  }

  function unbindListeners(): void {
    if (typeof document === 'undefined' || listenerCount === 0) return;
    listenerCount -= 1;
    if (listenerCount > 0) return;

    hide();
    document.removeEventListener('pointerdown', onPointerDown);
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('mouseover', onMouseOver);
    document.removeEventListener('mouseout', onMouseOut);
    document.removeEventListener('focusin', onFocusIn);
    document.removeEventListener('focusout', onFocusOut);
    document.removeEventListener('click', onClick);
    document.removeEventListener('scroll', onScrollOrResize, true);
    document.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', onScrollOrResize);
    window.removeEventListener('blur', hide);
  }

  return {
    state: readonly(state),
    updatePlacement,
    hide,
    bindListeners,
    unbindListeners
  };
}
