import { usePwaInstall } from '@/composables/usePwaInstall';
import { isTauriApp } from '@/utils/tauri';

export default defineNuxtPlugin(() => {
  if (import.meta.client && !isTauriApp()) {
    usePwaInstall();

    if ('serviceWorker' in navigator) {
      if (import.meta.dev) {
        navigator.serviceWorker
          .getRegistrations()
          .then((registrations) => {
            for (const registration of registrations) {
              registration.unregister().catch(() => {});
            }
          })
          .catch(() => {});
        if ('caches' in window) {
          caches
            .keys()
            .then((keys) => {
              for (const key of keys) {
                caches.delete(key).catch(() => {});
              }
            })
            .catch(() => {});
        }
        return;
      }

      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js')
          .then((registration) => {
            registration.addEventListener('updatefound', () => {
              const newWorker = registration.installing;
              if (!newWorker) return;

              newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  const updaterStore = useUpdaterStore();
                  updaterStore.patch({
                    available: true,
                    version: '',
                    name: '',
                    body: '',
                    readyToInstall: true
                  });
                  updaterStore.showWebBanner = true;
                }
              });
            });
          })
          .catch(() => {});
      });
    }
  }
});
