import { usePwaInstall } from '@/composables/usePwaInstall';
import { isTauriApp } from '@/utils/tauri';

export default defineNuxtPlugin(() => {
  if (import.meta.client && !isTauriApp()) {
    usePwaInstall();

    if ('serviceWorker' in navigator) {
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
