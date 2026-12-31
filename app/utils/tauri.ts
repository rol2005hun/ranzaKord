import { invoke, isTauri } from '@tauri-apps/api/core';
import { openUrl } from '@tauri-apps/plugin-opener';

export function isTauriApp(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    '__TAURI_INTERNALS__' in window ||
    Boolean((window as unknown as { isTauri?: boolean }).isTauri) ||
    window.location.origin.includes('tauri.localhost') ||
    window.location.protocol === 'tauri:' ||
    isTauri()
  );
}

export async function openExternalUrl(url: string): Promise<void> {
  if (/android|iphone|ipad/i.test(navigator.userAgent)) {
    await openUrl(url);
    return;
  }
  await invoke('open_external_url', { url });
}

export function isTauriDesktopApp(): boolean {
  return isTauriApp() && !/android|iphone|ipad|ipod/i.test(navigator.userAgent);
}

export async function finishSplash(): Promise<void> {
  if (!isTauriDesktopApp()) return;
  try {
    await invoke('finish_splash');
  } catch (error) {
    console.error('Failed to show the main window:', error);
  }
}
