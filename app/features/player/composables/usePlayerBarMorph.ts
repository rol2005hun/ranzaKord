import type { Ref } from 'vue';
import type { PlayerBarMorph } from '@/features/player/types/playerBarMorph.types';

const MORPH_SCROLL_RATIO = 0.6;
const FADE_END = 0.3;
const TIMELINE_MS = 1000;
const MORPH_MEDIA = '(min-width: 769px) and (prefers-reduced-motion: no-preference)';
const MOVE_EASING = 'ease-in-out';

export function usePlayerBarMorph(rootRef: Ref<HTMLElement | null>): PlayerBarMorph {
  const isMorphing = ref(false);
  const isDocked = ref(false);
  let animations: Animation[] = [];

  function animate(element: Element | null, keyframes: Keyframe[]): Animation[] {
    if (!element) return [];
    const animation = element.animate(keyframes, { duration: TIMELINE_MS, fill: 'both' });
    animation.pause();
    return [animation];
  }

  function getFontSize(element: Element): number {
    return Number.parseFloat(getComputedStyle(element).fontSize);
  }

  function createAnimations(root: HTMLElement): Animation[] {
    const findSource = (name: string): Element | null =>
      root.querySelector(`[data-morph-source='${name}']`);
    const findTarget = (name: string): Element | null =>
      root.querySelector(`[data-morph-target='${name}']`);

    const sourceBar = findSource('bar');
    const targetBar = findTarget('bar');
    const section = targetBar?.parentElement;
    if (!sourceBar || !targetBar || !section) return [];

    const sourceRect = sourceBar.getBoundingClientRect();
    const targetRect = targetBar.getBoundingClientRect();
    const stickyShift = targetRect.top - section.getBoundingClientRect().top;
    const sourceStyle = getComputedStyle(sourceBar);

    const move = (name: string, isText: boolean): Animation[] => {
      const source = findSource(name);
      const target = findTarget(name);
      if (!source || !target) return [];
      const from = source.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      const scale = isText ? getFontSize(source) / getFontSize(target) : from.width / to.width;
      const x = from.left - to.left;
      const y = from.top + from.height / 2 - (to.top - stickyShift + to.height / 2);
      return animate(target, [
        {
          transform: `translate(${x}px, ${y}px) scale(${scale})`,
          transformOrigin: '0 50%',
          fontWeight: getComputedStyle(source).fontWeight,
          easing: MOVE_EASING
        },
        {
          transform: 'translate(0px, 0px) scale(1)',
          transformOrigin: '0 50%',
          fontWeight: getComputedStyle(target).fontWeight
        }
      ]);
    };

    const createTextWidthAnimation = (): Animation[] => {
      const source = findSource('title');
      const target = findTarget('title');
      const info = findTarget('info');
      if (!source || !target || !info) return [];
      const scale = getFontSize(source) / getFontSize(target);
      const startWidth = Math.ceil(source.getBoundingClientRect().width / scale) + 1;
      const padding = Math.max(0, info.getBoundingClientRect().width - startWidth);
      return animate(info, [
        { paddingRight: `${padding}px`, easing: MOVE_EASING },
        { paddingRight: '0px' }
      ]);
    };

    const startInset = [
      sourceRect.top - (targetRect.top - stickyShift),
      targetRect.right - sourceRect.right,
      targetRect.bottom - stickyShift - sourceRect.bottom,
      sourceRect.left - targetRect.left
    ]
      .map((side) => `${side}px`)
      .join(' ');

    return [
      ...move('cover', false),
      ...move('title', true),
      ...move('artist', true),
      ...move('play', false),
      ...createTextWidthAnimation(),
      ...animate(findTarget('surface'), [
        {
          inset: startInset,
          borderRadius: sourceStyle.borderTopLeftRadius,
          borderColor: sourceStyle.borderTopColor,
          opacity: 0,
          easing: MOVE_EASING
        },
        { opacity: 1, offset: FADE_END },
        {
          inset: '0px 0px 0px 0px',
          borderRadius: '0px',
          borderColor: 'transparent transparent var(--color-border)',
          opacity: 1
        }
      ]),
      ...animate(findTarget('back'), [
        { opacity: 0 },
        { opacity: 0, offset: 1 - FADE_END },
        { opacity: 1 }
      ]),
      ...animate(sourceBar, [{ opacity: 1 }, { opacity: 0, offset: FADE_END }, { opacity: 0 }])
    ];
  }

  function cancelAnimations(): void {
    animations.forEach((animation) => animation.cancel());
    animations = [];
  }

  function reset(): void {
    cancelAnimations();
    isMorphing.value = false;
    isDocked.value = false;
  }

  function sync(): void {
    const root = rootRef.value;
    if (!root || root.scrollTop <= 0 || !window.matchMedia(MORPH_MEDIA).matches) {
      reset();
      return;
    }
    if (animations.length === 0) animations = createAnimations(root);
    if (animations.length === 0) {
      reset();
      return;
    }

    const progress = Math.min(1, root.scrollTop / (root.clientHeight * MORPH_SCROLL_RATIO));
    animations.forEach((animation) => {
      animation.currentTime = progress * TIMELINE_MS;
    });
    isMorphing.value = true;
    isDocked.value = progress >= FADE_END;
  }

  function refresh(): void {
    cancelAnimations();
    sync();
  }

  onBeforeUnmount(reset);

  return { isMorphing, isDocked, sync, refresh };
}
