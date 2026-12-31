export default defineNuxtRouteMiddleware((to) => {
  const authStore = useAuthStore();

  const roomInvite = useCookie<string | null>('room_invite', { maxAge: 900 });
  const publicRoutes = ['/login', '/auth/save-token', '/unauthorized'];

  if (to.path.startsWith('/__nuxt')) return;

  let isHydrating: boolean;
  try {
    isHydrating = Boolean(useNuxtApp()?.isHydrating);
  } catch {
    isHydrating = false;
  }

  if (import.meta.client && !isHydrating && !authStore.isAuthenticated) {
    const hasStoredToken = Boolean(
      localStorage.getItem('auth_token') ||
      sessionStorage.getItem('auth_token') ||
      localStorage.getItem('ranzakord_demo_session')
    );
    if (hasStoredToken) {
      authStore.restoreCachedUser();
    }
  }

  if (!authStore.isAuthenticated && !publicRoutes.includes(to.path)) {
    if (to.path.startsWith('/room/')) roomInvite.value = to.path;
    return navigateTo('/login');
  }

  if (authStore.isAuthenticated) {
    const hasAccess = authStore.currentUser?.hasAccess ?? false;

    if (!hasAccess && to.path !== '/unauthorized' && to.path !== '/auth/save-token') {
      return navigateTo('/unauthorized');
    }

    if (hasAccess && (to.path === '/login' || to.path === '/unauthorized')) {
      return navigateTo('/');
    }

    if (hasAccess && to.path === '/' && roomInvite.value?.startsWith('/room/')) {
      const invitePath = roomInvite.value;
      roomInvite.value = null;
      return navigateTo(invitePath);
    }
  }
});
