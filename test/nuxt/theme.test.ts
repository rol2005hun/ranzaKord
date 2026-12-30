import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';

import { useTheme } from '../../app/features/theme/composables/useTheme';
import { useThemeStore } from '../../app/features/theme/stores/useThemeStore';
import { useLayoutStore } from '../../app/features/core/stores/useLayoutStore';
import { DEFAULT_APPEARANCE } from '../../app/features/theme/constants/appearance';

describe('Theme Module', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useThemeStore().applyAppearance({ ...DEFAULT_APPEARANCE, decor: 'none' });
  });

  it('starts with the black theme and the calm layout', () => {
    const store = useThemeStore();
    store.initialize();
    const root = document.documentElement;
    expect(root.getAttribute('data-theme')).toBe('black');
    expect(root.getAttribute('data-layout')).toBe('calm');
    expect(root.getAttribute('data-decor')).toBe('none');
    expect(store.currentCustomPalette.primary.hex).toBe('#ffffff');
  });

  it('changes the theme without touching the layout or the decoration', async () => {
    const store = useThemeStore();
    store.setLayout('studio');
    store.setDecor('walker');
    store.setTheme('light');
    await nextTick();
    expect(store.appearance).toMatchObject({ theme: 'light', layout: 'studio', decor: 'walker' });
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-decor')).toBe('walker');
  });

  it('applies the menu and queue preset of a layout', () => {
    const layoutStore = useLayoutStore();
    const { setLayout } = useTheme();
    setLayout('cover');
    expect(layoutStore.isSidebarExpanded).toBe(false);
    expect(layoutStore.isRightSidebarOpen).toBe(false);
    setLayout('studio');
    expect(layoutStore.isSidebarExpanded).toBe(true);
    expect(layoutStore.isRightSidebarOpen).toBe(true);
  });

  it('uses the decoration color until another accent is chosen', () => {
    const store = useThemeStore();
    store.setAccent('blue');
    const blue = store.currentCustomPalette.primary.hex;
    store.setDecor('walker');
    expect(store.currentCustomPalette.primary.hex).toBe('#ffde00');
    store.setDecor('none');
    expect(store.currentCustomPalette.primary.hex).toBe(blue);
    store.setDecor('walker');
    store.setAccent('green');
    expect(store.hasDecorAccent).toBe(false);
  });

  it('exposes the custom color through css variables', async () => {
    const store = useThemeStore();
    store.setCustomColor('#ff0000');
    await nextTick();
    expect(store.accentId).toBe('custom');
    expect(document.documentElement.style.getPropertyValue('--color-primary-h')).toBe('0');
  });

  it('ignores unknown saved values', () => {
    const store = useThemeStore();
    store.applyAppearance({ theme: 'future', layout: 'x', accent: 5, customColor: 'red' });
    expect(store.appearance).toEqual(DEFAULT_APPEARANCE);
  });
});
