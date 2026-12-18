import { isTauri } from '@tauri-apps/api/core';

export default defineNuxtPlugin(async (nuxtApp) => {
  if (!isTauri()) {
    return;
  }

  const { onOpenUrl, getCurrent } = await import('@tauri-apps/plugin-deep-link');
  const processedUrls = new Set<string>();

  const processUrl = async (urlText: string) => {
    if (!urlText || processedUrls.has(urlText)) {
      return;
    }

    try {
      const url = new URL(urlText);

      const isCustomScheme = url.protocol === 'ranzakord:';
      const isAppLink =
        (url.protocol === 'https:' || url.protocol === 'http:') && url.pathname.startsWith('/auth');

      if (!isCustomScheme && !isAppLink) {
        return;
      }

      const token = url.searchParams.get('token');
      const remember = url.searchParams.get('remember') !== '0';

      if (!token) {
        console.warn('[DEEP_LINK] No token found in URL parameters!');
        return;
      }

      processedUrls.add(urlText);

      if (remember) {
        localStorage.setItem('auth_token', token);
      } else {
        sessionStorage.setItem('auth_token', token);
      }

      await nuxtApp.runWithContext(async () => {
        const { fetchUser, isAuthenticated } = useAuth();
        await fetchUser();
        if (isAuthenticated.value) {
          await navigateTo('/');
        } else {
          console.error(
            '[DEEP_LINK] User is still not authenticated after fetchUser! Token might be rejected.'
          );
        }
      });
    } catch (err) {
      console.error('[DEEP_LINK] Failed to process URL:', err);
    }
  };

  let unlistenOpenUrl: (() => void) | null = null;
  try {
    unlistenOpenUrl = await onOpenUrl(async (urls: string[]) => {
      for (const url of urls) {
        await processUrl(url);
      }
    });
  } catch (e) {
    console.error('[DEEP_LINK] Failed to register onOpenUrl listener:', e);
  }

  try {
    const initialUrls = await getCurrent();
    if (initialUrls && initialUrls.length > 0) {
      for (const urlText of initialUrls) {
        await processUrl(urlText);
      }
    }
  } catch {
    void 0;
  }

  const onAndroidIntent = async (e: Event) => {
    const event = e as CustomEvent<string>;
    if (event.detail && typeof event.detail === 'string') {
      await processUrl(event.detail);
    }
  };

  const onFocus = async () => {
    try {
      const urls = await getCurrent();
      if (urls && urls.length > 0) {
        for (const urlText of urls) {
          await processUrl(urlText);
        }
      }
    } catch {
      void 0;
    }
  };

  window.addEventListener('android_intent', onAndroidIntent);
  window.addEventListener('focus', onFocus);
  window.addEventListener('beforeunload', () => {
    unlistenOpenUrl?.();
    unlistenOpenUrl = null;
    window.removeEventListener('android_intent', onAndroidIntent);
    window.removeEventListener('focus', onFocus);
  });
});
