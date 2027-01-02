import { countFittingRows, findScroller, getVisibleBottom } from '@/utils/skeletonRows';

import type { Ref } from 'vue';

export function useSkeletonRows(
  containerRef: Ref<HTMLElement | null>,
  initialCount: number
): Readonly<Ref<number>> {
  const count = ref(initialCount);
  const scroller = shallowRef<HTMLElement | null>(null);
  const { height: windowHeight } = useWindowSize();

  function measure(): void {
    const container = containerRef.value;
    const [first, second] = container?.children ?? [];
    scroller.value = container && findScroller(container);
    if (!container || !first) return;
    const { top, height } = first.getBoundingClientRect();
    const rowHeight = second ? second.getBoundingClientRect().top - top : height;
    count.value = countFittingRows(getVisibleBottom(container) - top, rowHeight);
  }

  watch([containerRef, windowHeight], measure, { flush: 'post' });
  useResizeObserver(scroller, measure);
  onMounted(measure);

  return readonly(count);
}
