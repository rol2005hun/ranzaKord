<script setup lang="ts">
const nuxtApp = useNuxtApp();
const route = useRoute();
const { titlebarMeta } = useTitlebarMeta();

const isTauriApp = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
const isMobile =
  typeof window !== 'undefined' && /android|ios|iphone|ipad/i.test(navigator.userAgent);
const isMaximized = ref(false);
const isWindowFullscreen = ref(false);
const pageTitle = ref('');
const imageFailed = ref(false);

const routeIcon = computed(() => {
  const path = route.path;
  if (path === '/') return 'ph:house-fill';
  if (path.startsWith('/search')) return 'ph:magnifying-glass';
  if (path.startsWith('/offline')) return 'ph:wifi-slash';
  if (path.startsWith('/stream-stats')) return 'ph:chart-line-up';
  if (path.startsWith('/stats')) return 'ph:chart-bar-fill';
  if (path.startsWith('/login')) return 'ph:sign-in';
  if (path.startsWith('/unauthorized')) return 'ph:lock-key';
  if (path.startsWith('/playlist/')) return 'ph:music-notes-fill';
  if (path.startsWith('/album/')) return 'ph:vinyl-record';
  if (path.startsWith('/artist/')) return 'ph:microphone-stage';
  if (path.startsWith('/user/')) return 'ph:user-circle';
  return '';
});

const activeMeta = computed(() =>
  titlebarMeta.value.routePath === route.path ? titlebarMeta.value : {}
);
const resolvedImage = computed(() => (imageFailed.value ? '' : activeMeta.value.image || ''));
const resolvedIcon = computed(() => activeMeta.value.icon || routeIcon.value);

watch(
  () => activeMeta.value.image,
  () => {
    imageFailed.value = false;
  }
);

let titleObserver: MutationObserver | null = null;
let resizeHandler: (() => void) | null = null;

function cleanupTitlebarListeners(): void {
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler);
    resizeHandler = null;
  }
}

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
    imageFailed.value = false;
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
      const syncWindowState = async () => {
        isMaximized.value = await appWindow.isMaximized();
        isWindowFullscreen.value = await appWindow.isFullscreen();
        localStorage.setItem('window-maximized', String(isMaximized.value));
        document.documentElement.style.setProperty(
          '--titlebar-height',
          isWindowFullscreen.value ? '0px' : '32px'
        );
      };
      await syncWindowState();

      resizeHandler = () => {
        void syncWindowState();
      };
      window.addEventListener('resize', resizeHandler);
    }
  } catch (err) {
    console.error('Failed to init titlebar:', err);
  }
});

onBeforeUnmount(() => {
  titleObserver?.disconnect();
  cleanupTitlebarListeners();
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
  <div
    v-if="isTauriApp && !isMobile && !isWindowFullscreen"
    class="titlebar"
    role="region"
    aria-label="Window Titlebar">
    <div class="titlebar-left" data-tauri-drag-region>
      <img src="/logo.webp" alt="Logo" class="titlebar-icon" />
      <span class="titlebar-title">{{ $t('core.appName') }}</span>
    </div>

    <div class="titlebar-middle" data-tauri-drag-region>
      <span v-if="pageTitle" class="titlebar-page-title">
        <img
          v-if="resolvedImage"
          :src="resolvedImage"
          alt=""
          referrerpolicy="no-referrer"
          class="titlebar-page-avatar"
          :class="{ 'titlebar-page-avatar--rounded': activeMeta.rounded }"
          @error="imageFailed = true" />
        <AppIcon v-else-if="resolvedIcon" :name="resolvedIcon" class="titlebar-page-icon" />
        <span class="titlebar-page-text">{{ pageTitle }}</span>
      </span>
    </div>

    <div class="titlebar-right">
      <button
        type="button"
        class="titlebar-button titlebar-button--minimize"
        :aria-label="$t('core.actions.minimize')"
        :data-tooltip="$t('core.actions.minimize')"
        data-tooltip-position="bottom"
        @click="minimize">
        <AppIcon name="ph:minus" />
      </button>
      <button
        type="button"
        class="titlebar-button titlebar-button--maximize"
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
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--color-text-secondary);
  pointer-events: none;
}

.titlebar-page-avatar {
  width: 16px;
  height: 16px;
  border-radius: 3px;
  object-fit: cover;
  flex-shrink: 0;

  &--rounded {
    border-radius: 50%;
  }
}

.titlebar-page-icon {
  font-size: 14px;
  flex-shrink: 0;
}

.titlebar-page-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
  transition:
    background 0.15s ease,
    color 0.15s ease;
  cursor: default;
  font-size: 16px;

  &:hover {
    background: var(--color-surface-hover);
    color: var(--color-text-primary);
  }

  &--minimize {
    color: rgba(245, 158, 11, 0.82);

    &:hover {
      background: rgba(245, 158, 11, 0.16);
      color: #fbbf24;
    }
  }

  &--maximize {
    color: rgba(16, 185, 129, 0.82);

    &:hover {
      background: rgba(16, 185, 129, 0.16);
      color: #34d399;
    }
  }

  &--close {
    color: rgba(239, 68, 68, 0.85);

    &:hover {
      background: #e81123;
      color: #fff;
    }
  }
}
</style>
