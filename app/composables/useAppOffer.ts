import type { AppPlatform, UseAppOffer } from '@/types';

import { isPwaApp } from '@/utils/pwa';
import { isTauriApp } from '@/utils/tauri';

const OFFER_DELAY_MS = 1500;
const HIDDEN_ROUTES = ['/login', '/auth', '/unauthorized', '/room'];

export function detectPlatform(userAgent: string): AppPlatform {
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'ios';
  if (/android/i.test(userAgent)) return 'android';
  if (/windows/i.test(userAgent)) return 'windows';
  if (/macintosh|mac os/i.test(userAgent)) return 'mac';
  if (/linux/i.test(userAgent)) return 'linux';
  return 'other';
}

export function useAppOffer(): UseAppOffer {
  const authStore = useAuthStore();
  const route = useRoute();
  const wasOffered = useLocalStorage('app-offer-seen', false);
  const isOpen = ref(false);

  const canOffer = computed(
    () =>
      authStore.isAuthenticated &&
      !wasOffered.value &&
      !HIDDEN_ROUTES.some((path) => route.path.startsWith(path))
  );

  const { start, stop } = useTimeoutFn(
    () => {
      if (!canOffer.value || isTauriApp() || isPwaApp()) return;
      isOpen.value = true;
    },
    OFFER_DELAY_MS,
    { immediate: false }
  );

  onMounted(() => {
    watch(canOffer, (isAllowed) => (isAllowed ? start() : stop()), { immediate: true });
  });

  watch(isOpen, (isVisible) => {
    if (!isVisible) wasOffered.value = true;
  });

  return { isOpen };
}
