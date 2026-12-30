<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import { isTauriApp } from '@/utils/tauri';

const { htmlAttributes, cssVariables, activeDecor, initialize } = useTheme();

const htmlInlineStyle = computed(() =>
  Object.entries(cssVariables.value)
    .map(([name, value]) => `${name}: ${value}`)
    .join('; ')
);

const { locale } = useI18n({ useScope: 'global' });
const { showUpdateModal } = useAppUpdate();
const layoutStore = useLayoutStore();
const playerStore = usePlayerStore();

useGlobalShortcuts();
useAdaptiveTheme();

const { initNetworkListener } = useNetworkStatus();

onMounted(() => {
  initialize();
  initNetworkListener();
});

const isTauriDesktop = ref(false);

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
    style: htmlInlineStyle.value,
    lang: locale.value,
    class: isTauriDesktop.value ? 'is-tauri' : undefined
  },
  bodyAttrs: {
    class: playerStore.isAudioReactiveLyrics ? 'audio-reactive-lyrics' : ''
  }
}));

onMounted(async () => {
  if (isTauriApp() && !/android|ios|iphone|ipad/i.test(navigator.userAgent)) {
    isTauriDesktop.value = true;
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      await getCurrentWindow().show();
    } catch (err) {
      console.error('Failed to initialize Tauri window:', err);
    }
  }
});
</script>

<template>
  <div :class="{ 'is-tauri': isTauriDesktop }">
    <ClientOnly>
      <AppTitlebar v-if="isTauriDesktop && !layoutStore.isMiniPlayer" />
    </ClientOnly>
    <NuxtRouteAnnouncer />
    <div v-show="!layoutStore.isMiniPlayer">
      <NuxtLayout>
        <NuxtPage />
      </NuxtLayout>
    </div>
    <AppToast />
    <ClientOnly>
      <AppGlobalTooltip />
      <AppUpdateModal v-model="showUpdateModal" />
      <AppWebUpdateToast />
      <SettingsModal />
      <AppSnowEffect v-if="activeDecor === 'christmas'" />
    </ClientOnly>

    <Teleport to="body">
      <MinimalistView v-if="layoutStore.isMinimalistView" />
      <ClientOnly>
        <MiniPlayer />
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
</style>
