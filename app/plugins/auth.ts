import { saveRoomInvite } from '@/features/rooms/utils/roomInvite';

export default defineNuxtPlugin({
  name: 'auth',
  enforce: 'post',
  async setup(nuxtApp) {
    const { fetchUser, isAuthenticated } = useAuth();
    const publicRoutes = ['/login', '/auth/save-token', '/unauthorized'];

    async function leaveMismatchedPage(): Promise<void> {
      const { path } = useRouter().currentRoute.value;
      if (!isAuthenticated.value) {
        saveRoomInvite(path);
        if (!publicRoutes.includes(path)) await navigateTo('/login');
        return;
      }
      const hasAccess = useAuthStore().currentUser?.hasAccess ?? false;
      if (hasAccess && (path === '/login' || path === '/unauthorized')) {
        await navigateTo('/');
      } else if (!hasAccess && path !== '/unauthorized' && path !== '/auth/save-token') {
        await navigateTo('/unauthorized');
      }
    }

    async function refreshClientUser(): Promise<void> {
      if (typeof fetchUser !== 'function') return;
      await fetchUser();
      await leaveMismatchedPage();
    }

    if (import.meta.server) {
      if (typeof fetchUser === 'function') {
        await fetchUser();
      }
    } else if (!isAuthenticated.value) {
      const restoreAndSyncClientUser = (): boolean => {
        const hasStoredToken = Boolean(
          localStorage.getItem('auth_token') ||
          sessionStorage.getItem('auth_token') ||
          localStorage.getItem('ranzakord_demo_session')
        );
        return hasStoredToken ? useAuthStore().restoreCachedUser() : false;
      };

      if (nuxtApp?.isHydrating && typeof nuxtApp.hook === 'function') {
        nuxtApp.hook('app:mounted', () => {
          const settled = restoreAndSyncClientUser() ? leaveMismatchedPage() : Promise.resolve();
          void settled.then(refreshClientUser);
        });
      } else {
        const restored = restoreAndSyncClientUser();
        if (restored) {
          void refreshClientUser();
        } else {
          await refreshClientUser();
        }
      }
    }
  }
});
