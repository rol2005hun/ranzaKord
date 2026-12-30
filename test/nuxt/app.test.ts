import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import App from '../../app/app.vue';
import { mockNuxtImport } from '@nuxt/test-utils/runtime';
import { computed, ref } from 'vue';
import * as tauriCore from '@tauri-apps/api/core';
import { createPinia, setActivePinia } from 'pinia';

// Mock Tauri
vi.mock('@tauri-apps/api/core', () => ({
  isTauri: vi.fn(),
  invoke: vi.fn().mockResolvedValue(undefined)
}));

const mockGetCurrentWindow = vi.fn().mockReturnValue({ show: vi.fn() });
vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => mockGetCurrentWindow(),
  Window: {
    getByLabel: vi.fn().mockResolvedValue({ close: vi.fn() })
  }
}));

const mockThemeId = ref('black');

mockNuxtImport('useTheme', () => {
  return () => ({
    htmlAttributes: computed(() => ({ 'data-theme': mockThemeId.value })),
    cssVariables: ref({}),
    activeDecor: ref('none'),
    initialize: vi.fn()
  });
});

mockNuxtImport('useI18n', () => {
  return () => ({
    locale: { value: 'en' },
    t: (key: string) => key
  });
});

mockNuxtImport('useAppUpdate', () => {
  return () => ({
    showUpdateModal: ref(false),
    showWebBanner: ref(false),
    updateInfo: ref({ available: false }),
    checkForUpdates: vi.fn(),
    installUpdate: vi.fn(),
    dismissWebBanner: vi.fn()
  });
});

const { mockUseHead } = vi.hoisted(() => ({
  mockUseHead: vi.fn()
}));
mockNuxtImport('useHead', () => mockUseHead);

describe('app.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockThemeId.value = 'black';
    vi.mocked(tauriCore.isTauri).mockReturnValue(false);
    if (typeof window !== 'undefined') {
      delete (window as unknown as Window & Record<string, unknown>).__TAURI_INTERNALS__;
    }
    setActivePinia(createPinia());
  });

  const mountApp = () => {
    return mount(App, {
      global: {
        stubs: {
          NuxtRouteAnnouncer: true,
          NuxtLayout: { template: '<div><slot/></div>' },
          NuxtPage: true,
          AppToast: true,
          NuxtErrorBoundary: { template: '<div><slot/></div>' },
          ClientOnly: { template: '<div><slot/></div>' },
          AppUpdateModal: true,
          AppDownloadModal: true,
          AppTitlebar: true
        }
      }
    });
  };

  it('renders correctly', () => {
    const wrapper = mountApp();
    expect(wrapper.find('nuxt-route-announcer-stub').exists()).toBe(true);
    expect(wrapper.find('nuxt-page-stub').exists()).toBe(true);
    expect(wrapper.find('.app-version-overlay').exists()).toBe(true);
  });

  it('calls useHead with proper theme and locale', () => {
    mockThemeId.value = 'light';
    mountApp();
    expect(mockUseHead).toHaveBeenCalled();
    const calls = mockUseHead.mock.calls;
    const headArg = calls[calls.length - 1]?.[0];
    expect(headArg).toBeDefined();
    const headObj = typeof headArg === 'function' ? headArg() : headArg;
    expect(headObj.htmlAttrs['data-theme']).toBe('light');
    expect(headObj.htmlAttrs['lang']).toBe('en');
  });

  it('swaps the splash window for the main one in Tauri', async () => {
    vi.mocked(tauriCore.isTauri).mockReturnValue(true);
    Object.defineProperty(window, '__TAURI_INTERNALS__', { value: true, configurable: true });
    mountApp();

    await vi.waitFor(() => expect(tauriCore.invoke).toHaveBeenCalledWith('finish_splash'), {
      timeout: 2000
    });
  });

  it('leaves the splash window alone in a browser', async () => {
    mountApp();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(tauriCore.invoke).not.toHaveBeenCalled();
  });
});
