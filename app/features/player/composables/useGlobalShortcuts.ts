import { register, unregisterAll, isRegistered } from '@tauri-apps/plugin-global-shortcut';
import { usePlayerStore } from '../stores/usePlayerStore';
import { useActivePlayback } from './useActivePlayback';
import { isTauri } from '@tauri-apps/api/core';

export function useGlobalShortcuts() {
  const playerStore = usePlayerStore();
  const playback = useActivePlayback();

  const SHORTCUTS = {
    PLAY_PAUSE: 'CommandOrControl+Alt+Space',
    NEXT: 'CommandOrControl+Alt+Right',
    PREVIOUS: 'CommandOrControl+Alt+Left'
  };

  function handleWebKeydown(e: KeyboardEvent) {
    if (!playerStore.globalShortcutsEnabled) return;

    const isMac = navigator.userAgent.toLowerCase().includes('mac');
    const cmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;

    if (cmdOrCtrl && e.altKey) {
      if (e.code === 'Space') {
        e.preventDefault();
        playback.toggle();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        playback.next();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        playback.prev();
      }
    }
  }

  let shortcutTaskChain: Promise<void> = Promise.resolve();

  function isMobileDevice(): boolean {
    return typeof navigator !== 'undefined' && /android|ios|iphone|ipad/i.test(navigator.userAgent);
  }

  async function doRegisterShortcuts() {
    if (!import.meta.client || isMobileDevice()) return;
    try {
      if (!(await isTauri())) {
        window.removeEventListener('keydown', handleWebKeydown);
        if (playerStore.globalShortcutsEnabled) {
          window.addEventListener('keydown', handleWebKeydown);
        }
        return;
      }

      await unregisterAll();

      if (!playerStore.globalShortcutsEnabled) return;

      const playPauseRegistered = await isRegistered(SHORTCUTS.PLAY_PAUSE);
      if (!playPauseRegistered) {
        await register(SHORTCUTS.PLAY_PAUSE, () => {
          playback.toggle();
        });
      }

      const nextRegistered = await isRegistered(SHORTCUTS.NEXT);
      if (!nextRegistered) {
        await register(SHORTCUTS.NEXT, () => {
          playback.next();
        });
      }

      const prevRegistered = await isRegistered(SHORTCUTS.PREVIOUS);
      if (!prevRegistered) {
        await register(SHORTCUTS.PREVIOUS, () => {
          playback.prev();
        });
      }
    } catch (error) {
      console.error('Failed to register global shortcuts:', error);
    }
  }

  function registerShortcuts(): Promise<void> {
    shortcutTaskChain = shortcutTaskChain.then(() => doRegisterShortcuts()).catch(() => {});
    return shortcutTaskChain;
  }

  async function doCleanupShortcuts() {
    if (!import.meta.client || isMobileDevice()) return;
    try {
      if (await isTauri()) {
        await unregisterAll();
      } else {
        window.removeEventListener('keydown', handleWebKeydown);
      }
    } catch (error) {
      console.error('Failed to unregister global shortcuts:', error);
    }
  }

  function cleanupShortcuts(): Promise<void> {
    shortcutTaskChain = shortcutTaskChain.then(() => doCleanupShortcuts()).catch(() => {});
    return shortcutTaskChain;
  }

  onMounted(() => {
    registerShortcuts();
    window.addEventListener('beforeunload', cleanupShortcuts);
  });

  onBeforeUnmount(() => {
    window.removeEventListener('beforeunload', cleanupShortcuts);
    cleanupShortcuts();
  });

  watch(
    () => playerStore.globalShortcutsEnabled,
    () => {
      registerShortcuts();
    }
  );

  return {
    registerShortcuts,
    cleanupShortcuts
  };
}
