import { LAYOUT_OPTIONS, THEME_OPTIONS } from '../constants/appearance';

import type { LayoutId, ThemeId } from '../types/theme.types';

export function useTheme() {
  const store = useThemeStore();
  const layoutStore = useLayoutStore();

  function setTheme(id: ThemeId): void {
    store.setTheme(id);
  }

  function setLayout(id: LayoutId): void {
    store.setLayout(id);
    const preset = LAYOUT_OPTIONS.find((layout) => layout.id === id);
    if (preset) layoutStore.applyLayoutPreset(preset.sidebar, preset.queuePanel);
  }

  return {
    themeId: computed(() => store.themeId),
    layoutId: computed(() => store.layoutId),
    activeDecor: computed(() => store.activeDecor),
    currentCustomPalette: computed(() => store.currentCustomPalette),
    htmlAttributes: computed(() => store.htmlAttributes),
    cssVariables: computed(() => store.cssVariables),
    themes: THEME_OPTIONS,
    layouts: LAYOUT_OPTIONS,
    setTheme,
    setLayout,
    setCustomColor: (hex: string) => store.setCustomColor(hex),
    initialize: () => store.initialize()
  };
}
