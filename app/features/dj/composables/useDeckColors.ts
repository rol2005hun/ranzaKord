import { THEME_OPTIONS } from '@/features/theme/constants/appearance';
import { ensureContrast, getContrastColor } from '@/utils/color';
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { DeckColors, DeckId } from '../types/dj.types';
import type { ComputedRef } from 'vue';

const FALLBACKS: Record<DeckId, string> = { a: '#b8402a', b: '#1f5fd0' };

export function useDeckColors(id: DeckId): ComputedRef<DeckColors> {
  const store = useDjStore();
  const themeStore = useThemeStore();
  const cover = computed(() =>
    resizeImageUrl(store.decks[id].track?.thumbnailUrl, IMAGE_SIZE.thumb)
  );
  const coverColor = useImageColor(cover);

  return computed(() => {
    const fill = coverColor.value ?? FALLBACKS[id];
    const theme = THEME_OPTIONS.find((option) => option.id === themeStore.themeId);
    const accent = ensureContrast(fill, theme?.background ?? '#000000', 5.5);
    return { accent, onAccent: getContrastColor(accent), fill };
  });
}
