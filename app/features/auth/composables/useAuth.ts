import { isTauri as checkIsTauri } from '@tauri-apps/api/core';

import { openExternalUrl } from '@/utils/tauri';

import type { UseAuthReturn } from '../types/auth.types';

export function useAuth(): UseAuthReturn {
  const store = useAuthStore();
  const isTauri = computed(() => import.meta.client && checkIsTauri());

  const nuxtApp = useNuxtApp();
  const config = useRuntimeConfig();
  const requestFetch = import.meta.server
    ? (useRequestFetch() as unknown as (req: string) => Promise<unknown>)
    : null;

  function getLoginUrl(rememberMe: boolean = false): string {
    const origin = encodeURIComponent(window.location.origin);
    const lang = nuxtApp.$i18n?.locale?.value || 'en';
    const desktopAuth = isTauri.value ? '&desktop=1' : '';
    const rememberAuth = rememberMe ? '&remember=1' : '';
    const rawBaseUrl = (config.public.baseUrl as string) || '';
    const baseUrl =
      isTauri.value && rawBaseUrl ? rawBaseUrl.replace(/\/+$/, '') : window.location.origin;
    return isTauri.value && baseUrl
      ? `${baseUrl}/auth/login?source=${origin}&lang=${lang}${desktopAuth}${rememberAuth}`
      : `/auth/login?source=${origin}&lang=${lang}${desktopAuth}${rememberAuth}`;
  }

  async function loginWithRanzaKonnect(rememberMe: boolean = false): Promise<void> {
    const loginUrl = getLoginUrl(rememberMe);
    if (isTauri.value) {
      await openExternalUrl(loginUrl);
    } else {
      window.location.assign(loginUrl);
    }
  }

  async function logout() {
    navigateTo('/login');
    store.clearSession();

    if (import.meta.client) {
      localStorage.removeItem('auth_token');
      sessionStorage.removeItem('auth_token');
      document.cookie.split(';').forEach((c) => {
        document.cookie = c
          .replace(/^ +/, '')
          .replace(/=.*/, `=;expires=${new Date(0).toUTCString()};path=/`);
      });
    }

    $fetch(useApiUrl('/auth/logout'), { method: 'POST' }).catch(() => null);
  }

  async function fetchUser() {
    if (import.meta.client && localStorage.getItem('ranzakord_demo_session') === 'true') {
      store.loginAsDemo();
      return;
    }
    if (store.currentUser?.isDemo) return;
    if (import.meta.client && !navigator.onLine) {
      if (store.restoreCachedUser()) return;
    }
    try {
      const fetcher =
        import.meta.server && requestFetch
          ? requestFetch
          : ($fetch as unknown as (req: string, opts?: unknown) => Promise<unknown>);
      const token = import.meta.client
        ? localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token')
        : null;
      const user = token
        ? ((await fetcher(useApiUrl('/api/me'), {
            headers: { Authorization: `Bearer ${token}`, 'x-h3-session': token }
          })) as unknown)
        : ((await fetcher(useApiUrl('/api/me'))) as unknown);
      if (user && typeof user === 'object' && 'sub' in user) {
        store.setUser(
          user as { sub: string; name: string; email: string; picture?: string; hasAccess: boolean }
        );
      } else {
        store.setUser(null);
      }
    } catch (err: unknown) {
      const statusCode =
        (err as { statusCode?: number; status?: number } | null)?.statusCode ??
        (err as { status?: number } | null)?.status;
      if (statusCode === 401 || statusCode === 403) {
        store.setUser(null);
        return;
      }
      if (!store.restoreCachedUser()) {
        store.setUser(null);
      }
    }
  }

  return {
    isAuthenticated: computed(() => store.isAuthenticated),
    currentUser: computed(() => store.currentUser),
    isTauri,
    getLoginUrl,
    loginWithRanzaKonnect,
    logout,
    fetchUser
  };
}
