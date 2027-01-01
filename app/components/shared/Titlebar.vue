<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { TitlebarPage } from '@/types';

const nuxtApp = useNuxtApp();
const route = useRoute();
const layoutStore = useLayoutStore();
const { titlebarMeta } = useTitlebarMeta();

const isTauriApp = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
const isMobile =
  typeof window !== 'undefined' && /android|ios|iphone|ipad/i.test(navigator.userAgent);
const isAvailable = ref(true);
const isMaximized = ref(isTauriApp && localStorage.getItem('window-maximized') !== 'false');
const isWindowFullscreen = ref(false);
const pageTitle = ref('');
const imageFailed = ref(false);

const PAGES: TitlebarPage[] = [
  { path: '/search', icon: 'ph:magnifying-glass', title: 'search.page.title' },
  { path: '/library', icon: 'ph:books', title: 'library.title' },
  { path: '/dj', icon: 'ph:vinyl-record', title: 'dj.title' },
  { path: '/settings', icon: 'ph:gear', title: 'settings.title' },
  { path: '/offline', icon: 'ph:wifi-slash', title: 'offline.title' },
  { path: '/stream-stats', icon: 'ph:chart-line-up', title: 'streamStats.title' },
  { path: '/stats', icon: 'ph:chart-bar-fill', title: 'core.nav.wrapped' },
  { path: '/login', icon: 'ph:sign-in', title: 'core.nav.signIn' },
  { path: '/unauthorized', icon: 'ph:lock-key', title: 'auth.unauthorized.title' },
  { path: '/playlist/', icon: 'ph:music-notes-fill' },
  { path: '/album/', icon: 'ph:vinyl-record' },
  { path: '/artist/', icon: 'ph:microphone-stage' },
  { path: '/user/', icon: 'ph:user-circle' }
];
const HOME: TitlebarPage = { path: '/', icon: 'ph:house-fill', title: 'core.nav.home' };

const currentPage = computed(() =>
  route.path === HOME.path ? HOME : PAGES.find(({ path }) => route.path.startsWith(path))
);

const activeMeta = computed(() =>
  titlebarMeta.value.routePath === route.path ? titlebarMeta.value : {}
);
const resolvedImage = computed(() => (imageFailed.value ? '' : activeMeta.value.image || ''));
const resolvedIcon = computed(() => activeMeta.value.icon || currentPage.value?.icon || '');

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

let isTitlebarUnmounted = false;
let resizeTimer: ReturnType<typeof setTimeout> | null = null;

onMounted(async () => {
  isTitlebarUnmounted = false;
  isAvailable.value = isTauriApp && !isMobile;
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
      if (isTitlebarUnmounted) return;
      const appWindow = getCurrentWindow();
      const syncWindowState = async () => {
        if (isTitlebarUnmounted) return;
        const isWaitingBehindSplash = !(await appWindow.isVisible());
        isMaximized.value = isWaitingBehindSplash || (await appWindow.isMaximized());
        isWindowFullscreen.value = await appWindow.isFullscreen();
        localStorage.setItem('window-maximized', String(isMaximized.value));
        if (isWindowFullscreen.value) {
          document.documentElement.style.setProperty('--titlebar-height', '0px');
        } else {
          document.documentElement.style.removeProperty('--titlebar-height');
        }
      };
      await syncWindowState();
      if (isTitlebarUnmounted) return;

      resizeHandler = () => {
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          void syncWindowState();
        }, 120);
      };
      window.addEventListener('resize', resizeHandler, { passive: true });
    }
  } catch (err) {
    console.error('Failed to init titlebar:', err);
  }
});

onBeforeUnmount(() => {
  isTitlebarUnmounted = true;
  if (resizeTimer) {
    clearTimeout(resizeTimer);
    resizeTimer = null;
  }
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

const router = useRouter();
const canGoBack = ref(false);
const canGoForward = ref(false);

function syncHistory(): void {
  const state = window.history.state as { back?: string | null; forward?: string | null } | null;
  canGoBack.value = Boolean(state?.back);
  canGoForward.value = Boolean(state?.forward);
}

onMounted(syncHistory);
watch(
  () => route.fullPath,
  () => window.setTimeout(syncHistory, 0)
);
</script>

<template>
  <div
    v-if="isAvailable && !isWindowFullscreen"
    class="titlebar"
    :class="{
      'titlebar--hidden': layoutStore.isMinimalistView && layoutStore.isMinimalistControlsHidden
    }"
    role="region"
    aria-label="Window Titlebar">
    <div class="titlebar-left" data-tauri-drag-region>
      <img src="/logo.webp" alt="Logo" class="titlebar-icon" />
      <span class="titlebar-title">{{ $t('core.appName') }}</span>
      <button
        type="button"
        class="titlebar-history"
        :disabled="!canGoBack"
        :aria-label="$t('core.actions.back')"
        @click="router.back()">
        <AppIcon name="ph:caret-left" />
      </button>
      <button
        type="button"
        class="titlebar-history"
        :disabled="!canGoForward"
        :aria-label="$t('core.actions.forward')"
        @click="router.forward()">
        <AppIcon name="ph:caret-right" />
      </button>
    </div>

    <div class="titlebar-middle" data-tauri-drag-region>
      <span v-if="pageTitle || currentPage?.title" class="titlebar-page-title">
        <img
          v-if="resolvedImage"
          :src="resizeImageUrl(resolvedImage, IMAGE_SIZE.thumb)"
          alt=""
          referrerpolicy="no-referrer"
          class="titlebar-page-avatar"
          :class="{ 'titlebar-page-avatar--rounded': activeMeta.rounded }"
          @error="imageFailed = true" />
        <AppIcon v-else-if="resolvedIcon" :name="resolvedIcon" class="titlebar-page-icon" />
        <span class="titlebar-page-text">{{ pageTitle || $t(currentPage?.title ?? '') }}</span>
      </span>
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
  display: none;
  justify-content: space-between;
  align-items: center;
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 99999;
  transition:
    opacity 0.4s cubic-bezier(0.16, 1, 0.3, 1),
    transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);

  &--hidden {
    opacity: 0;
    transform: translateY(-100%);
    pointer-events: none;
  }
}

html.is-tauri .titlebar {
  display: flex;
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

.titlebar-history {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: var(--radius-md);
  background: none;
  color: var(--color-text-primary);
  cursor: pointer;

  &:hover:not(:disabled) {
    background: var(--color-surface-hover);
  }

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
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
