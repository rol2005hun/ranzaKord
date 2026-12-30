<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import { finishSplash, isTauriDesktopApp } from '@/utils/tauri';
import { useThemeStore } from '@/features/theme/stores/useThemeStore';

import type { NuxtError } from '#app';

import ErrorScreen from '@/features/error/components/ErrorScreen.vue';
import RecordArt from '@/features/error/components/RecordArt.vue';
import TapeArt from '@/features/error/components/TapeArt.vue';

const props = defineProps<{
  error: NuxtError;
}>();

const { t } = useI18n({ useScope: 'global' });
const themeStore = useThemeStore();

const VISIBLE_STACK_LINES = 4;

const isDesktopApp = ref(false);
const isCopied = ref(false);

useHead(() => ({
  htmlAttrs: {
    ...themeStore.htmlAttributes,
    class: isDesktopApp.value ? 'is-tauri' : undefined,
    style: Object.entries(themeStore.cssVariables)
      .map(([name, value]) => `${name}: ${value}`)
      .join('; ')
  }
}));

const statusCode = computed(() => props.error.status ?? props.error.statusCode ?? 500);
const is404 = computed(() => statusCode.value === 404);
const visibleStack = computed(() =>
  props.error.stack?.split('\n').slice(0, VISIBLE_STACK_LINES).join('\n')
);

function goTo(path: string): void {
  clearError({ redirect: path });
}

function reload(): void {
  window.location.reload();
}

async function copyDetails(): Promise<void> {
  const details = [
    `${statusCode.value} ${props.error.message}`,
    window.location.pathname,
    props.error.stack
  ];
  try {
    await navigator.clipboard.writeText(details.filter(Boolean).join('\n'));
    isCopied.value = true;
  } catch {
    isCopied.value = false;
  }
}

onMounted(() => {
  isDesktopApp.value = isTauriDesktopApp();
  void finishSplash();
});
</script>

<template>
  <main class="error-page">
    <AppTitlebar />

    <ErrorScreen
      v-if="is404"
      :title="t('core.error.notFound')"
      :description="t('core.error.notFoundDesc')">
      <template #actions>
        <AppButton data-test="home" @click="goTo('/')">{{ t('core.error.home') }}</AppButton>
        <AppButton variant="secondary" @click="goTo('/search')">
          {{ t('core.error.search') }}
        </AppButton>
      </template>
      <template #art><RecordArt /></template>
    </ErrorScreen>

    <ErrorScreen
      v-else
      :title="t('core.error.fatalTitle')"
      :description="t('core.error.fatalDescription')">
      <div class="error-page__log" role="region" tabindex="0" :aria-label="t('core.error.details')">
        <div class="error-page__message">{{ statusCode }} {{ error.message }}</div>
        <pre v-if="visibleStack" class="error-page__stack">{{ visibleStack }}</pre>
      </div>
      <template #actions>
        <AppButton data-test="reload" @click="reload">
          <AppIcon name="ph:arrows-clockwise" />
          {{ t('core.error.reload') }}
        </AppButton>
        <AppButton variant="secondary" @click="copyDetails">
          {{ t(isCopied ? 'core.error.copied' : 'core.error.copy') }}
        </AppButton>
        <AppButton variant="ghost" data-test="home" @click="goTo('/')">
          {{ t('core.error.homeShort') }}
        </AppButton>
      </template>
      <template #art><TapeArt /></template>
    </ErrorScreen>
  </main>
</template>

<style scoped lang="scss">
.error-page {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  height: 100dvh;
  padding-top: var(--titlebar-height, 0px);
  background: var(--color-bg);

  &__log {
    max-height: 200px;
    margin-top: var(--space-6);
    padding: 14px var(--space-4);
    overflow-y: auto;
    border-radius: var(--radius-md);
    background: var(--color-surface);
    color: var(--color-text-secondary);
    font-family: ui-monospace, Consolas, monospace;
    font-size: 0.8125rem;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }

  &__message {
    color: var(--color-text-primary);
    font-weight: var(--font-weight-medium);
  }

  &__stack {
    margin: 0;
    font: inherit;
    white-space: pre-wrap;
  }
}
</style>
