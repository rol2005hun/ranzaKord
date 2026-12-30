import type { MainNavItem } from '../types/navigation.types';

export function useMainNav() {
  const authStore = useAuthStore();

  const items = computed<MainNavItem[]>(() => {
    const nav: MainNavItem[] = [
      { to: '/', icon: 'ph:house', label: 'core.nav.home' },
      { to: '/search', icon: 'ph:magnifying-glass', label: 'core.nav.search' },
      { to: '/library', icon: 'ph:books', label: 'core.nav.library' }
    ];
    if (authStore.isDeveloper || isWrappedSeason()) {
      nav.push({
        to: '/stats',
        icon: 'ph:sparkle',
        label: 'core.nav.wrapped',
        isNew: isWrappedSeason()
      });
    }
    return nav;
  });

  const mobileItems = computed<MainNavItem[]>(() => items.value.slice(0, 4));

  return { items, mobileItems };
}
