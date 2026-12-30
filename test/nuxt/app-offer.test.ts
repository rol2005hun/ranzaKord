import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { defineComponent, h, nextTick } from 'vue';

import { detectPlatform, useAppOffer } from '../../app/composables/useAppOffer';
import { useAuthStore } from '../../app/features/auth/stores/useAuthStore';

const isTauriApp = vi.hoisted(() => vi.fn(() => false));
const isPwaApp = vi.hoisted(() => vi.fn(() => false));
vi.mock('@/utils/tauri', async (original) => ({ ...(await original<object>()), isTauriApp }));
vi.mock('@/utils/pwa', () => ({ isPwaApp }));

const Host = defineComponent({
  setup() {
    const { isOpen } = useAppOffer();
    return { isOpen };
  },
  render: () => h('div')
});

describe('useAppOffer', () => {
  beforeEach(() => {
    localStorage.clear();
    isTauriApp.mockReturnValue(false);
    isPwaApp.mockReturnValue(false);
    useAuthStore().$patch({
      user: { sub: 'u1', name: 'User', email: 'user@example.com', hasAccess: true }
    });
  });

  async function openHost() {
    const wrapper = await mountSuspended(Host, { route: '/library' });
    await new Promise((resolve) => setTimeout(resolve, 1700));
    return wrapper;
  }

  it('opens once for a signed-in browser user', async () => {
    const wrapper = await openHost();
    expect(wrapper.vm.isOpen).toBe(true);

    wrapper.vm.isOpen = false;
    await nextTick();
    await nextTick();
    expect(localStorage.getItem('app-offer-seen')).toBe('true');
    wrapper.unmount();

    const next = await openHost();
    expect(next.vm.isOpen).toBe(false);
  });

  it.each([
    ['the desktop app', isTauriApp],
    ['the installed web app', isPwaApp]
  ])('stays closed in %s', async (_name, check) => {
    check.mockReturnValue(true);
    const wrapper = await openHost();
    expect(wrapper.vm.isOpen).toBe(false);
  });
});

describe('detectPlatform', () => {
  it.each([
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'windows'],
    ['Mozilla/5.0 (Linux; Android 14; Pixel 8)', 'android'],
    ['Mozilla/5.0 (X11; Linux x86_64)', 'linux'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 'ios'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'mac'],
    ['', 'other']
  ])('reads %s as %s', (userAgent, platform) => {
    expect(detectPlatform(userAgent)).toBe(platform);
  });
});
