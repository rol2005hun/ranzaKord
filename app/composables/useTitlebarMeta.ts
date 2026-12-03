import type { TitlebarPageMeta } from '@/types';

export function useTitlebarMeta() {
  const titlebarMeta = useState<TitlebarPageMeta>('titlebar-page-meta', () => ({}));

  function setTitlebarMeta(meta: TitlebarPageMeta): void {
    titlebarMeta.value = meta;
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
