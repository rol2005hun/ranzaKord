import { ROOM_INVITE_COOKIE, saveRoomInvite } from '@/features/rooms/utils/roomInvite';

import type { FetchRequest, FetchOptions } from 'ofetch';

export default defineNuxtPlugin({
  name: 'auth-interceptor',
  enforce: 'post',
  setup(nuxtApp) {
    const originalFetch = globalThis.$fetch as (
      request: FetchRequest,
      options?: FetchOptions
    ) => Promise<unknown>;

    const wrappedFetch = (async (request: FetchRequest, options?: FetchOptions) => {
      try {
        return await originalFetch(request, options);
      } catch (error: unknown) {
        const fetchError = error as { response?: { status?: number } };
        if (fetchError?.response?.status === 401 && import.meta.client) {
          const authStore = useAuthStore();

          if (
            !authStore.currentUser?.isDemo &&
            window.location.pathname !== '/login' &&
            !window.location.pathname.startsWith('/auth/save-token')
          ) {
            document.cookie.split(';').forEach((c) => {
              if (c.trim().startsWith(`${ROOM_INVITE_COOKIE}=`)) return;
              document.cookie = c
                .replace(/^ +/, '')
                .replace(/=.*/, `=;expires=${new Date(0).toUTCString()};path=/`);
            });

            saveRoomInvite(window.location.pathname);

            localStorage.removeItem('auth_token');
            sessionStorage.removeItem('auth_token');

            authStore.clearSession();

            nuxtApp.runWithContext(() => {
              navigateTo('/login');
            });
          }
        }
        throw error;
      }
    }) as typeof $fetch;

    Object.assign(wrappedFetch, originalFetch);
    try {
      globalThis.$fetch = wrappedFetch;
    } catch {
      Object.defineProperty(globalThis, '$fetch', {
        value: wrappedFetch,
        writable: true,
        configurable: true
      });
    }
  }
});
