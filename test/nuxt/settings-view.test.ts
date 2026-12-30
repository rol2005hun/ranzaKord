import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SettingsView from '@/features/settings/components/SettingsView.vue';

const { route } = vi.hoisted(() => ({
  route: { path: '/settings', query: {} as { tab?: string } }
}));

mockNuxtImport('useRoute', () => () => route);

const stubs = {
  AccountSettings: { template: '<div class="mock-account" />' },
  AppearanceSettings: { template: '<div class="mock-appearance" />' },
  PlayerSettings: { template: '<div class="mock-player" />' },
  AudioSettings: { template: '<div class="mock-audio" />' },
  InfoSettings: { template: '<div class="mock-info" />' }
};

describe('SettingsView.vue', () => {
  beforeEach(() => {
    route.query = {};
  });

  it('shows the account panel by default', async () => {
    const wrapper = await mountSuspended(SettingsView, { global: { stubs } });
    expect(wrapper.find('.mock-account').exists()).toBe(true);
    expect(wrapper.find('.mock-appearance').exists()).toBe(false);
  });

  it.each(['appearance', 'player', 'audio', 'info'])(
    'opens the %s panel from the url',
    async (tab) => {
      route.query = { tab };
      const wrapper = await mountSuspended(SettingsView, { global: { stubs } });
      expect(wrapper.find(`.mock-${tab}`).exists()).toBe(true);
      expect(wrapper.find('.settings__tab--active').attributes('href')).toBe(
        `/settings?tab=${tab}`
      );
    }
  );

  it('falls back to the account panel for a tab the user cannot open', async () => {
    route.query = { tab: 'youtube' };
    const wrapper = await mountSuspended(SettingsView, { global: { stubs } });
    expect(wrapper.find('.mock-account').exists()).toBe(true);
    expect(wrapper.findAll('.settings__tab')).toHaveLength(5);
  });
});
