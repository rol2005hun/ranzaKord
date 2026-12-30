import { beforeEach, describe, expect, it } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';

import { DEFAULT_APPEARANCE } from '@/features/theme/constants/appearance';
import { useThemeStore } from '@/features/theme/stores/useThemeStore';

import AppearanceSettings from '@/features/settings/components/panels/AppearanceSettings.vue';

describe('AppearanceSettings.vue', () => {
  beforeEach(() => {
    useThemeStore().applyAppearance({ ...DEFAULT_APPEARANCE, decor: 'none' });
  });

  it('offers layouts, themes and decorations separately', async () => {
    const wrapper = await mountSuspended(AppearanceSettings);
    expect(wrapper.findAll('input[name="app-layout"]')).toHaveLength(3);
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
