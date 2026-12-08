export default defineNuxtPlugin({
  name: 'auth',
  enforce: 'post',
  async setup(nuxtApp) {
    const { fetchUser, isAuthenticated } = useAuth();
    const publicRoutes = ['/login', '/auth/save-token', '/unauthorized'];

    async function refreshClientUser(): Promise<void> {
      if (typeof fetchUser !== 'function') return;
      await fetchUser();
      const route = useRoute();
      if (isAuthenticated.value && route.path === '/login') {
        await navigateTo('/');
      } else if (!isAuthenticated.value && !publicRoutes.includes(route.path)) {
        await navigateTo('/login');
      }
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
          const restored = restoreAndSyncClientUser();
          if (restored) {
            const route = useRoute();
            const hasAccess = useAuthStore().currentUser?.hasAccess ?? false;
            if (hasAccess && (route.path === '/login' || route.path === '/unauthorized')) {
              void navigateTo('/');
            } else if (!hasAccess && route.path !== '/unauthorized') {
              void navigateTo('/unauthorized');
            }
          }
          void refreshClientUser();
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
