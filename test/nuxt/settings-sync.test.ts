import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useAuthStore } from '@/features/auth/stores/useAuthStore';
import { usePlayerStore } from '@/features/player/stores/usePlayerStore';
import { useThemeStore } from '@/features/theme/stores/useThemeStore';
import settingsSyncPlugin from '@/plugins/settings-sync.client';
import { nextTick } from 'vue';

import { mockNuxtImport } from '@nuxt/test-utils/runtime';

const mockFetch = vi.hoisted(() => vi.fn().mockResolvedValue({}));
mockNuxtImport('$fetch', () => mockFetch);

describe('settings-sync.client plugin', () => {
  let mockNuxtApp: {
    hook: ReturnType<typeof vi.fn>;
    _mountedCallback: (() => void) | null;
  };

  beforeEach(() => {
    vi.useFakeTimers();

    // Create Pinia and stores
    const pinia = createPinia();
    setActivePinia(pinia);

    const authStore = useAuthStore();
    authStore.setUser(null);

    const themeStore = useThemeStore();
    themeStore.themeId = 'black';

    const playerStore = usePlayerStore();
    playerStore.$patch({ crossfadeEnabled: false, eqEnabled: false });

    mockNuxtApp = {
      hook: vi.fn((event, callback) => {
        if (event === 'app:mounted') {
          mockNuxtApp._mountedCallback = callback;
        }
      }),
      _mountedCallback: null
    };

    mockFetch.mockReset();
    mockFetch.mockResolvedValue({});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('syncs from server to stores when user loads', async () => {
    settingsSyncPlugin(mockNuxtApp as unknown as ReturnType<typeof useNuxtApp>);
    if (mockNuxtApp._mountedCallback) mockNuxtApp._mountedCallback();

    const authStore = useAuthStore();
    const themeStore = useThemeStore();
    const playerStore = usePlayerStore();

    authStore.setUser({
      id: '1',
      username: 'test',
      sub: '1',
      name: 'test',
      email: 'test@example.com',
      hasAccess: true,
      settings: {
        appearance: { theme: 'light', layout: 'studio' },
        crossfadeEnabled: true,
        eqEnabled: true,
        isSlowedReverb: true,
        isSpatialAudio: true,
        bassBoostEnabled: true
      }
    } as unknown as NonNullable<ReturnType<typeof useAuthStore>['currentUser']>);

    await nextTick();

    expect(themeStore.themeId).toBe('light');
    expect(themeStore.layoutId).toBe('studio');
    expect(playerStore.crossfadeEnabled).toBe(true);
    expect(playerStore.eqEnabled).toBe(true);
    expect(playerStore.isSlowedReverb).toBe(true);
    expect(playerStore.isSpatialAudio).toBe(true);
    expect(playerStore.bassBoostEnabled).toBe(true);

    vi.advanceTimersByTime(2000);
    expect(mockFetch).not.toHaveBeenCalledWith('/api/me/settings', expect.anything());
  });

  it('syncs from stores to server when local state changes', async () => {
    settingsSyncPlugin(mockNuxtApp as unknown as ReturnType<typeof useNuxtApp>);
    if (mockNuxtApp._mountedCallback) mockNuxtApp._mountedCallback();

    const authStore = useAuthStore();
    const themeStore = useThemeStore();

    authStore.setUser({
      id: '1',
      username: 'test',
      sub: '1',
      name: 'test',
      email: 'test@example.com',
      hasAccess: true,
      settings: {}
    } as unknown as NonNullable<ReturnType<typeof useAuthStore>['currentUser']>);
    await nextTick();

    const playerStore = usePlayerStore();
    playerStore.$patch({ isSlowedReverb: true });
    themeStore.$patch({ themeId: 'graphite' });

    await nextTick();

    vi.advanceTimersByTime(1500);

    vi.useRealTimers();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(mockFetch).toHaveBeenCalledWith(
      '/api/me/settings',
      expect.objectContaining({
        method: 'PATCH',
        body: expect.objectContaining({
          appearance: expect.objectContaining({ theme: 'graphite' }),
          isSlowedReverb: true
        })
      })
    );
  });
});
