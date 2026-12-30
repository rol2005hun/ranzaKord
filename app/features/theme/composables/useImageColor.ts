import { ensureContrast } from '@/utils/color';
import { getPalette } from '@/utils/colorExtraction';

import type { Ref } from 'vue';

const WHITE = '#ffffff';

export function useImageColor(imageUrl: Ref<string | undefined>): Ref<string | null> {
  const color = ref<string | null>(null);

  watch(
    imageUrl,
    async (url) => {
      if (!import.meta.client) return;
      color.value = null;
      if (!url) return;
      const palette = await getPalette(
        useApiUrl(`/api/proxy-image?url=${encodeURIComponent(url)}`)
      );
      if (palette && imageUrl.value === url) {
        color.value = ensureContrast(palette.primary, WHITE);
      }
    },
    { immediate: true }
  );

  return color;
}
