<script setup lang="ts">
const nuxtApp = useNuxtApp();
const route = useRoute();

const isTauriApp = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
const isMobile =
  typeof window !== 'undefined' && /android|ios|iphone|ipad/i.test(navigator.userAgent);
const isMaximized = ref(false);
const pageTitle = ref('');

let titleObserver: MutationObserver | null = null;

function syncPageTitle(): void {
  if (typeof document === 'undefined') return;
  const appName =
    (nuxtApp.$i18n as { t?: (key: string) => string } | undefined)?.t?.('core.appName') ||
    'ranzaKord';
  const raw = document.title.trim();
  const suffixPattern = new RegExp(`\\s*[-|•]\\s*${appName}$`, 'i');
  const cleaned = raw.replace(suffixPattern, '').trim();
  pageTitle.value = cleaned && cleaned.toLowerCase() !== appName.toLowerCase() ? cleaned : '';
}

watch(
  () => route.fullPath,
  () => {
    nextTick(syncPageTitle);
  }
);

onMounted(async () => {
  syncPageTitle();

  if (typeof MutationObserver !== 'undefined') {
    const titleEl = document.querySelector('title');
    if (titleEl) {
      titleObserver = new MutationObserver(syncPageTitle);
      titleObserver.observe(titleEl, { childList: true, characterData: true, subtree: true });
    }
  }

  try {
    if (isTauriApp && !isMobile) {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      const appWindow = getCurrentWindow();
      isMaximized.value = await appWindow.isMaximized();
      localStorage.setItem('window-maximized', String(isMaximized.value));

      appWindow.onResized(async () => {
        isMaximized.value = await appWindow.isMaximized();
        localStorage.setItem('window-maximized', String(isMaximized.value));
      });
    }
  } catch (err) {
    console.error('Failed to init titlebar:', err);
  }
});

onBeforeUnmount(() => {
  titleObserver?.disconnect();
});

async function minimize() {
  if (isMobile) return;
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  getCurrentWindow().minimize();
}

async function toggleMaximize() {
  if (isMobile) return;
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  getCurrentWindow().toggleMaximize();
}

async function close() {
  if (isMobile) return;
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  getCurrentWindow().close();
}
</script>

<template>
  <div v-if="isTauriApp && !isMobile" class="titlebar" role="region" aria-label="Window Titlebar">
    <div class="titlebar-left" data-tauri-drag-region @dblclick="toggleMaximize">
      <img src="/logo.webp" alt="Logo" class="titlebar-icon" />
      <span class="titlebar-title">{{ $t('core.appName') }}</span>
    </div>

    <div class="titlebar-middle" data-tauri-drag-region @dblclick="toggleMaximize">
      <span v-if="pageTitle" class="titlebar-page-title">{{ pageTitle }}</span>
    </div>

    <div class="titlebar-right">
      <button
        type="button"
        class="titlebar-button"
        :aria-label="$t('core.actions.minimize')"
        :data-tooltip="$t('core.actions.minimize')"
        data-tooltip-position="bottom"
        @click="minimize">
        <AppIcon name="ph:minus" />
      </button>
      <button
        type="button"
        class="titlebar-button"
        :aria-label="isMaximized ? $t('core.actions.restore') : $t('core.actions.maximize')"
        :data-tooltip="isMaximized ? $t('core.actions.restore') : $t('core.actions.maximize')"
        data-tooltip-position="bottom"
        @click="toggleMaximize">
        <AppIcon :name="isMaximized ? 'ph:copy' : 'ph:square'" />
      </button>
      <button
        type="button"
        class="titlebar-button titlebar-button--close"
        :aria-label="$t('core.actions.close')"
        :data-tooltip="$t('core.actions.close')"
        data-tooltip-position="bottom"
        @click="close">
        <AppIcon name="ph:x" />
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.titlebar {
  height: var(--titlebar-height, 32px);
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  user-select: none;
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 99999;
}

.titlebar-left {
  display: flex;
  align-items: center;
  padding-left: var(--space-3);
  gap: var(--space-2);
  height: 100%;
}

.titlebar-icon {
  width: 16px;
  height: 16px;
  pointer-events: none;
}

.titlebar-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-secondary);
  pointer-events: none;
}

.titlebar-middle {
  flex: 1;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
}

.titlebar-page-title {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  max-width: calc(100% - 320px);
  font-size: 12px;
  font-weight: 500;
  color: var(--color-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
}

.titlebar-right {
  display: flex;
  height: 100%;
}

.titlebar-button {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  width: 46px;
  height: 100%;
  border: none;
  background: transparent;
  padding: 0;
  color: var(--color-text-secondary);
  transition: background 0.1s;
  cursor: default;
  font-size: 16px;

  &:hover {
    background: var(--color-surface-hover);
    color: var(--color-text-primary);
  }

  &--close:hover {
    background: #e81123;
    color: #fff;
  }
}
</style>
