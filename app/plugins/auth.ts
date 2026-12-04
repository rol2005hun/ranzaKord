export default defineNuxtPlugin({
  name: 'auth',
  enforce: 'post',
  async setup(nuxtApp) {
    const { fetchUser, isAuthenticated } = useAuth();

    if (import.meta.server) {
      await fetchUser();
    } else if (!isAuthenticated.value) {
      if (nuxtApp?.isHydrating && typeof nuxtApp.hook === 'function') {
        nuxtApp.hook('app:mounted', async () => {
          await fetchUser();
          if (isAuthenticated.value && useRoute().path === '/login') {
            await navigateTo('/');
          }
        });
      } else {
        await fetchUser();
      }
    }
  }
});
