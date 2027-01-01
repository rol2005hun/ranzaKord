import type { MainNavItem } from '../types/navigation.types';

const DJ_PATH = '/dj';
const DJ_NEW_UNTIL = new Date(2027, 2, 1);

export function useMainNav() {
  const authStore = useAuthStore();
  const newReleasesStore = useNewReleasesStore();

  const items = computed<MainNavItem[]>(() => {
    const nav: MainNavItem[] = [
      {
        to: '/',
        icon: 'ph:house',
        label: 'core.nav.home',
        isNew: newReleasesStore.hasUnseen
      },
      { to: '/search', icon: 'ph:magnifying-glass', label: 'core.nav.search' },
      { to: '/library', icon: 'ph:books', label: 'core.nav.library' },
      {
        to: DJ_PATH,
        icon: 'ph:vinyl-record',
        label: 'dj.title',
        isNew: new Date() < DJ_NEW_UNTIL
      }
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

  const mobileItems = computed<MainNavItem[]>(() =>
    items.value.filter(({ to }) => to !== DJ_PATH).slice(0, 4)
  );

  return { items, mobileItems };
}
