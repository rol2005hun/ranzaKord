import type { TitlebarPageMeta } from '@/types';

const MAX_TITLEBAR_ROUTE_CACHE = 50;

export function useTitlebarMeta() {
  const route = useRoute();
  const titlebarMeta = useState<TitlebarPageMeta>('titlebar-page-meta', () => ({}));
  const routeCache = useState<Record<string, TitlebarPageMeta>>('titlebar-route-cache', () => ({}));

  function setTitlebarMeta(meta: Omit<TitlebarPageMeta, 'routePath'>): void {
    titlebarMeta.value = { ...meta, routePath: route.path };
  }

  function primeTitlebarMeta(path: string, meta: Omit<TitlebarPageMeta, 'routePath'>): void {
    const nextCache: Record<string, TitlebarPageMeta> = {};
    const entries = Object.entries(routeCache.value).filter(([k]) => k !== path);
    const trimmed =
      entries.length >= MAX_TITLEBAR_ROUTE_CACHE
        ? entries.slice(entries.length - MAX_TITLEBAR_ROUTE_CACHE + 1)
        : entries;
    for (const [k, v] of trimmed) {
      nextCache[k] = v;
    }
    nextCache[path] = { ...meta, routePath: path };
    routeCache.value = nextCache;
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
