import { resolveUserRank } from '#shared/utils/rank';

import type { OAuthUser } from '../types/auth.types';

const CACHED_USER_KEY = 'ranzakord_cached_user';

export const useAuthStore = defineStore('auth', () => {
  const user = ref<OAuthUser | null>(null);

  const isAuthenticated = computed(() => !!user.value);
  const currentUser = computed(() => user.value);
  const rank = computed(() => resolveUserRank(user.value?.roles));
  const isDeveloper = computed(() => {
    const roles = user.value?.roles || [];
    return roles.some((r) =>
      ['developer', 'dev', 'admin', 'ranzakreator'].includes(r.toLowerCase())
    );
  });

  function setUser(data: OAuthUser | null) {
    user.value = data;
    if (import.meta.client) {
      if (data && !data.isDemo) {
        localStorage.setItem(CACHED_USER_KEY, JSON.stringify(data));
      } else if (data === null) {
        localStorage.removeItem(CACHED_USER_KEY);
      }
    }
  }

  function restoreCachedUser(): boolean {
    if (!import.meta.client) return false;
    try {
      const raw = localStorage.getItem(CACHED_USER_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as OAuthUser;
      if (parsed && typeof parsed === 'object' && 'sub' in parsed) {
        user.value = parsed;
        return true;
      }
    } catch {
      void 0;
    }
    return false;
  }

  function clearSession() {
    user.value = null;
    if (import.meta.client) {
      localStorage.removeItem('ranzakord_demo_session');
      localStorage.removeItem(CACHED_USER_KEY);
    }
  }

  function loginAsDemo() {
    user.value = {
      sub: 'demo-user-id',
      name: 'Demo Felhasználó',
      email: 'demo@ranzakord.app',
      picture: '',
      hasAccess: true,
      roles: ['user'],
      isDemo: true
    };
    if (import.meta.client) {
      localStorage.setItem('ranzakord_demo_session', 'true');
    }
  }

  return {
    user,
    isAuthenticated,
    currentUser,
    isDeveloper,
    rank,
    setUser,
    restoreCachedUser,
    clearSession,
    loginAsDemo
  };
});
