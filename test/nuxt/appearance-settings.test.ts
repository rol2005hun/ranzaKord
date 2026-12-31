import { beforeEach, describe, expect, it } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';

import { useLayoutStore } from '@/features/core/stores/useLayoutStore';
import { DEFAULT_APPEARANCE } from '@/features/theme/constants/appearance';
import { useThemeStore } from '@/features/theme/stores/useThemeStore';

import AppearanceSettings from '@/features/settings/components/panels/AppearanceSettings.vue';

describe('AppearanceSettings.vue', () => {
  beforeEach(() => {
    useThemeStore().applyAppearance({ ...DEFAULT_APPEARANCE, decor: 'none' });
  });

  it('offers layouts, themes and decorations separately', async () => {
    const wrapper = await mountSuspended(AppearanceSettings);
    expect(wrapper.findAll('input[name="app-layout"]')).toHaveLength(4);
    expect(wrapper.findAll('input[name="app-theme"]')).toHaveLength(3);
    expect(wrapper.findAll('input[name="app-decor"]')).toHaveLength(5);
  });

  it('applies each choice to its own setting', async () => {
    const wrapper = await mountSuspended(AppearanceSettings);
    const store = useThemeStore();
    await wrapper.find('input[value="studio"]').trigger('change');
    await wrapper.find('input[value="light"]').trigger('change');
    await wrapper.find('input[value="football"]').trigger('change');
    expect(store.appearance).toMatchObject({
      layout: 'studio',
      theme: 'light',
      decor: 'football',
      isDecorAccent: true
    });
  });

  it('controls the side menu and the queue panel', async () => {
    const layoutStore = useLayoutStore();
    layoutStore.closeRightSidebar();
    const wasExpanded = layoutStore.isSidebarExpanded;
    const wrapper = await mountSuspended(AppearanceSettings);
    const [wide, narrow, visible, hidden] = wrapper.findAll('.theme-picker__panels button');

    await (wasExpanded ? narrow : wide)?.trigger('click');
    expect(layoutStore.isSidebarExpanded).toBe(!wasExpanded);

    await visible?.trigger('click');
    expect(layoutStore.isRightSidebarOpen).toBe(true);
    expect(layoutStore.rightSidebarMode).toBe('queue');
    await hidden?.trigger('click');
    expect(layoutStore.isRightSidebarOpen).toBe(false);
  });

  it('switches the player bar between full width and floating', async () => {
    const layoutStore = useLayoutStore();
    const wrapper = await mountSuspended(AppearanceSettings);
    const [fullWidth, floating] = wrapper.findAll('.theme-picker__bar');

    await floating?.trigger('click');
    expect(layoutStore.isPlayerFloating).toBe(true);
    expect(floating?.attributes('aria-pressed')).toBe('true');
    await fullWidth?.trigger('click');
    expect(layoutStore.isPlayerFloating).toBe(false);
  });

  it('switches the page shown in the previews', async () => {
    const wrapper = await mountSuspended(AppearanceSettings);
    expect(wrapper.findAll('.theme-preview__row')).toHaveLength(0);
    await wrapper.findAll('.theme-picker__page')[1]?.trigger('click');
    expect(wrapper.findAll('.theme-preview__row').length).toBeGreaterThan(0);
  });

  it('shows the color input only for the custom accent', async () => {
    const wrapper = await mountSuspended(AppearanceSettings);
    expect(wrapper.find('input[type="color"]').exists()).toBe(false);
    useThemeStore().setAccent('custom');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('input[type="color"]').exists()).toBe(true);
  });
});
