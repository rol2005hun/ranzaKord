<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import { finishSplash, isTauriDesktopApp } from '@/utils/tauri';

const { htmlAttributes, cssVariables, activeDecor, initialize } = useTheme();

const htmlInlineStyle = computed(() =>
  Object.entries(cssVariables.value)
    .map(([name, value]) => `${name}: ${value}`)
    .join('; ')
);

const { locale } = useI18n({ useScope: 'global' });
const { showUpdateModal } = useAppUpdate();
const { isOpen: isAppOfferOpen } = useAppOffer();
const layoutStore = useLayoutStore();
const playerStore = usePlayerStore();
const authStore = useAuthStore();

useGlobalShortcuts();
useAdaptiveTheme();

const { initNetworkListener } = useNetworkStatus();

onMounted(() => {
  initialize();
  initNetworkListener();
});

onNuxtReady(() => {
  import('@/features/player/components/MinimalistView.vue').catch(() => {});
});

const isTauriDesktop = ref(false);

watch(
  () => authStore.isAuthenticated,
  (isSignedIn) => {
    if (!isSignedIn) layoutStore.isMinimalistView = false;
  }
);

watch(
  () => playerStore.isAudioReactiveLyrics,
  (enabled) => {
    if (import.meta.client) {
      document.body.classList.toggle('audio-reactive-lyrics', Boolean(enabled));
    }
  },
  { immediate: true }
);

useHead(() => ({
  htmlAttrs: {
    ...htmlAttributes.value,
    'data-player': layoutStore.isPlayerFloating ? 'floating' : undefined,
    style: htmlInlineStyle.value,
    lang: locale.value,
    class: isTauriDesktop.value ? 'is-tauri' : undefined
  },
  bodyAttrs: {
    class: playerStore.isAudioReactiveLyrics ? 'audio-reactive-lyrics' : ''
  }
}));

onMounted(async () => {
  if (!isTauriDesktopApp()) return;
  isTauriDesktop.value = true;
  await finishSplash();
  await layoutStore.releaseMiniWindow();
});
</script>

<template>
  <div :class="{ 'is-tauri': isTauriDesktop }">
    <AppTitlebar v-if="!layoutStore.isMiniPlayer" />
    <NuxtRouteAnnouncer />
    <div v-show="!layoutStore.isMiniPlayer">
      <NuxtLayout>
        <NuxtPage />
      </NuxtLayout>
    </div>
    <AppToast />
    <ClientOnly>
      <AppGlobalTooltip />
      <LazyAppUpdateModal v-model="showUpdateModal" />
      <AppWebUpdateToast />
      <LazyAppDownloadModal v-model="isAppOfferOpen" is-offer />
      <LazyAppSnowEffect v-if="activeDecor === 'christmas'" />
    </ClientOnly>

    <Teleport to="body">
      <LazyMinimalistView v-if="layoutStore.isMinimalistView" />
      <ClientOnly>
        <LazyMiniPlayer />
      </ClientOnly>
    </Teleport>

    <div class="app-version-overlay" aria-hidden="true">
      v{{ useRuntimeConfig().public.appVersion }}
    </div>
  </div>
</template>

<style scoped>
.app-version-overlay {
  position: fixed;
  bottom: 0;
  right: 8px;
  z-index: 9999;
  font-size: 10px;
  color: var(--color-text-secondary);
  pointer-events: none;
  font-family: monospace;
}

@media (max-width: 768px) {
  .app-version-overlay {
    display: none;
  }
}
</style>
