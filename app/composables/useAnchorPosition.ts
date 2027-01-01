import type { ComputedRef, CSSProperties, Ref } from 'vue';

const EDGE_GAP = 16;
const ANCHOR_GAP = 8;

export function useAnchorPosition(
  popupRef: Ref<HTMLElement | null>,
  getAnchor: () => HTMLElement | null,
  isSheet: Ref<boolean>
): ComputedRef<CSSProperties | undefined> {
  const position = ref<CSSProperties>({ top: '0', left: '0', visibility: 'hidden' });

  function updatePosition(): void {
    if (!popupRef.value || isSheet.value) return;

    const { offsetWidth: width, offsetHeight: height } = popupRef.value;
    const maxLeft = window.innerWidth - width - EDGE_GAP;
    const maxTop = window.innerHeight - height - EDGE_GAP;
    const anchor = getAnchor();

    if (!anchor) {
      position.value = {
        top: `${(window.innerHeight - height) / 2}px`,
        left: `${(window.innerWidth - width) / 2}px`
      };
      return;
    }

    const rect = anchor.getBoundingClientRect();
    const below = rect.bottom + ANCHOR_GAP;
    const top = below > maxTop ? rect.top - height - ANCHOR_GAP : below;
    const left = rect.left + (rect.width - width) / 2;

    position.value = {
      top: `${Math.max(EDGE_GAP, top)}px`,
      left: `${Math.max(EDGE_GAP, Math.min(left, maxLeft))}px`
    };
  }

  useResizeObserver(popupRef, updatePosition);
  useEventListener('resize', updatePosition);
  onMounted(async () => {
    await nextTick();
    updatePosition();
  });

  return computed(() => (isSheet.value ? undefined : position.value));
}
