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
      const hasStoredToken = Boolean(
        localStorage.getItem('auth_token') ||
        sessionStorage.getItem('auth_token') ||
        localStorage.getItem('ranzakord_demo_session')
      );
      const restored = hasStoredToken ? useAuthStore().restoreCachedUser() : false;

      if (restored) {
        void refreshClientUser();
      } else if (nuxtApp?.isHydrating && typeof nuxtApp.hook === 'function') {
        nuxtApp.hook('app:mounted', () => {
          void refreshClientUser();
        });
      } else {
        await refreshClientUser();
      }
    }
  }
});
