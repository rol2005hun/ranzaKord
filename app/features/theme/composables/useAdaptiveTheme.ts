import { watch, onMounted } from 'vue';
import { usePlayerStore } from '@/features/player/stores/usePlayerStore';
import { useThemeStore } from '../stores/useThemeStore';
import { getPalette, type ColorPalette } from '@/utils/colorExtraction';

const MAX_PALETTE_CACHE_ENTRIES = 120;
const paletteCache = new Map<string, ColorPalette>();

function setPaletteCacheEntry(key: string, value: ColorPalette) {
  if (paletteCache.has(key)) {
    paletteCache.delete(key);
  } else if (paletteCache.size >= MAX_PALETTE_CACHE_ENTRIES) {
    const oldestKey = paletteCache.keys().next().value;
    if (oldestKey !== undefined) {
      paletteCache.delete(oldestKey);
    }
  }
  paletteCache.set(key, value);
}

if (import.meta.client) {
  try {
    const saved = localStorage.getItem('theme_paletteCache');
    if (saved) {
      const parsed = JSON.parse(saved);
      const entries = Object.entries(parsed).slice(-MAX_PALETTE_CACHE_ENTRIES);
      entries.forEach(([k, v]) => {
        paletteCache.set(k, v as ColorPalette);
      });
    }
  } catch {
    void 0;
  }
}

function savePaletteCache() {
  if (import.meta.client) {
    try {
      localStorage.setItem('theme_paletteCache', JSON.stringify(Object.fromEntries(paletteCache)));
    } catch {
      void 0;
    }
  }
}

export function useAdaptiveTheme() {
  const playerStore = usePlayerStore();
  const themeStore = useThemeStore();

  async function updateAdaptiveColor() {
    if (!themeStore.isAdaptiveThemeEnabled) {
      themeStore.adaptivePalette = null;
      return;
    }

    const targetUrl = playerStore.currentTrack?.thumbnailUrl;
    if (!targetUrl) {
      return;
    }

    try {
      if (paletteCache.has(targetUrl)) {
        const cached = paletteCache.get(targetUrl) || null;
        if (cached) {
          setPaletteCacheEntry(targetUrl, cached);
        }
        if (
          cached &&
          themeStore.adaptivePalette &&
          themeStore.adaptivePalette.primary === cached.primary &&
          themeStore.adaptivePalette.secondary === cached.secondary
        ) {
          return;
        }
        themeStore.adaptivePalette = cached;
        return;
      }

      const proxyUrl = `/api/proxy-image?url=${encodeURIComponent(targetUrl)}`;
      const palette = await getPalette(proxyUrl);

      if (palette) {
        setPaletteCacheEntry(targetUrl, palette);
        savePaletteCache();
        if (
          themeStore.isAdaptiveThemeEnabled &&
          playerStore.currentTrack?.thumbnailUrl === targetUrl
        ) {
          themeStore.adaptivePalette = palette;
        }
      }
    } catch {
      void 0;
    }
  }

  onMounted(() => {
    updateAdaptiveColor();
  });

  watch(
    () => playerStore.currentTrack?.thumbnailUrl,
    () => {
      updateAdaptiveColor();
    }
  );

  watch(
    () => themeStore.isAdaptiveThemeEnabled,
    () => {
      updateAdaptiveColor();
    }
  );
}
