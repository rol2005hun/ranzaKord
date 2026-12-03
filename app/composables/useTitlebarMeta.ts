import type { TitlebarPageMeta } from '@/types';

export function useTitlebarMeta() {
  const route = useRoute();
  const titlebarMeta = useState<TitlebarPageMeta>('titlebar-page-meta', () => ({}));

  function setTitlebarMeta(meta: Omit<TitlebarPageMeta, 'routePath'>): void {
    titlebarMeta.value = { ...meta, routePath: route.path };
  }

  function clearTitlebarMeta(): void {
    titlebarMeta.value = {};
  }

  return {
    titlebarMeta,
    setTitlebarMeta,
    clearTitlebarMeta
  };
}
