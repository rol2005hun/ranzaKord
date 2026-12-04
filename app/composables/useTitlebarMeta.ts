import type { TitlebarPageMeta } from '@/types';

export function useTitlebarMeta() {
  const route = useRoute();
  const titlebarMeta = useState<TitlebarPageMeta>('titlebar-page-meta', () => ({}));
  const routeCache = useState<Record<string, TitlebarPageMeta>>('titlebar-route-cache', () => ({}));

  function setTitlebarMeta(meta: Omit<TitlebarPageMeta, 'routePath'>): void {
    titlebarMeta.value = { ...meta, routePath: route.path };
  }

  function primeTitlebarMeta(path: string, meta: Omit<TitlebarPageMeta, 'routePath'>): void {
    routeCache.value[path] = { ...meta, routePath: path };
  }

  function getPrimedTitlebarMeta(path: string): TitlebarPageMeta | undefined {
    return routeCache.value[path];
  }

  function clearTitlebarMeta(): void {
    titlebarMeta.value = {};
  }

  return {
    titlebarMeta,
    setTitlebarMeta,
    primeTitlebarMeta,
    getPrimedTitlebarMeta,
    clearTitlebarMeta
  };
}
