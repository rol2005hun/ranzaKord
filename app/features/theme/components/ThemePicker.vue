<script setup lang="ts">
import { ACCENT_IDS, ACCENT_SHADES, DECOR_MODES } from '../constants/appearance';
import { resolveDecor } from '../utils/season';

import type { AccentId, DecorMode, ThemePreviewPage } from '../types/theme.types';

import ThemeOptionCard from './ThemeOptionCard.vue';
import ThemePreview from './ThemePreview.vue';

const themeStore = useThemeStore();
const layoutStore = useLayoutStore();
const { themes, layouts, setTheme, setLayout } = useTheme();

const previewPages: ThemePreviewPage[] = ['home', 'playlist', 'player'];
const previewPage = ref<ThemePreviewPage>('home');

const customColorValue = computed({
  get: () => themeStore.customColor,
  set: (hex: string) => themeStore.setCustomColor(hex)
});

const previewDecor = computed(() => (themeStore.hasDecorAccent ? themeStore.activeDecor : 'none'));

const previewAccent = computed(() => ({
  accent: themeStore.accentId,
  customColor: themeStore.customColor,
  coverColor: themeStore.adaptivePalette?.primary ?? null
}));

function getSwatch(id: AccentId): string {
  if (id === 'custom') return themeStore.customColor;
  if (id === 'cover') return themeStore.adaptivePalette?.primary ?? 'transparent';
  if (id === 'neutral') return 'var(--color-text-primary)';
  return ACCENT_SHADES[id].dark;
}

function isAccentActive(id: AccentId): boolean {
  return !themeStore.hasDecorAccent && themeStore.accentId === id;
}

const isQueueVisible = computed(
  () => layoutStore.isRightSidebarOpen && layoutStore.rightSidebarMode === 'queue'
);

function setSidebarWide(isWide: boolean): void {
  if (layoutStore.isSidebarExpanded !== isWide) layoutStore.toggleSidebar();
}

function setQueueVisible(isVisible: boolean): void {
  if (isVisible) layoutStore.openRightSidebar('queue');
  else layoutStore.closeRightSidebar();
}

function getDecor(mode: DecorMode) {
  return resolveDecor(mode, themeStore.today);
}
</script>

<template>
  <div class="theme-picker">
    <div class="theme-picker__pages" role="group" :aria-label="$t('theme.picker.preview')">
      <span class="theme-picker__pages-label">{{ $t('theme.picker.preview') }}</span>
      <button
        v-for="page in previewPages"
        :key="page"
        type="button"
        class="theme-picker__chip theme-picker__page"
        :class="{ 'theme-picker__chip--active': previewPage === page }"
        :aria-pressed="previewPage === page"
        @click="previewPage = page">
        {{ $t(`theme.picker.pages.${page}`) }}
      </button>
    </div>

    <fieldset class="theme-picker__group">
      <legend class="theme-picker__legend">{{ $t('theme.picker.layout') }}</legend>
      <div class="theme-picker__grid theme-picker__grid--layouts">
        <ThemeOptionCard
          v-for="layout in layouts"
          :key="layout.id"
          name="app-layout"
          :value="layout.id"
          :label="$t(`theme.layouts.${layout.id}.name`)"
          :description="$t(`theme.layouts.${layout.id}.description`)"
          :checked="themeStore.layoutId === layout.id"
          @select="setLayout(layout.id)">
          <ThemePreview
            :theme="themeStore.themeId"
            :layout="layout.id"
            :page="previewPage"
            :decor="previewDecor"
            v-bind="previewAccent" />
        </ThemeOptionCard>
      </div>
    </fieldset>

    <fieldset class="theme-picker__group">
      <legend class="theme-picker__legend">{{ $t('theme.picker.theme') }}</legend>
      <div class="theme-picker__grid">
        <ThemeOptionCard
          v-for="theme in themes"
          :key="theme.id"
          name="app-theme"
          :value="theme.id"
          :label="$t(`theme.themes.${theme.id}`)"
          :checked="themeStore.themeId === theme.id"
          @select="setTheme(theme.id)">
          <ThemePreview
            :theme="theme.id"
            :layout="themeStore.layoutId"
            :page="previewPage"
            :decor="previewDecor"
            v-bind="previewAccent" />
        </ThemeOptionCard>
      </div>
    </fieldset>

    <fieldset class="theme-picker__group">
      <legend class="theme-picker__legend">{{ $t('theme.picker.decor') }}</legend>
      <div class="theme-picker__grid theme-picker__grid--decor">
        <ThemeOptionCard
          v-for="mode in DECOR_MODES"
          :key="mode"
          name="app-decor"
          :value="mode"
          :label="$t(`theme.decor.${mode}.name`)"
          :description="$t(`theme.decor.${mode}.description`)"
          :checked="themeStore.decorMode === mode"
          @select="themeStore.setDecor(mode)">
          <ThemePreview
            :theme="themeStore.themeId"
            :layout="themeStore.layoutId"
            page="home"
            :decor="getDecor(mode)"
            v-bind="previewAccent" />
        </ThemeOptionCard>
      </div>
    </fieldset>

    <fieldset class="theme-picker__group">
      <legend class="theme-picker__legend">{{ $t('theme.picker.accent') }}</legend>
      <div class="theme-picker__chips">
        <button
          v-if="themeStore.activeDecor !== 'none'"
          type="button"
          class="theme-picker__chip"
          :class="{ 'theme-picker__chip--active': themeStore.hasDecorAccent }"
          :aria-pressed="themeStore.hasDecorAccent"
          @click="themeStore.enableDecorAccent()">
          {{ $t('theme.accents.decor') }}
        </button>
        <button
          v-for="accent in ACCENT_IDS"
          :key="accent"
          type="button"
          class="theme-picker__chip"
          :class="{ 'theme-picker__chip--active': isAccentActive(accent) }"
          :aria-pressed="isAccentActive(accent)"
          @click="themeStore.setAccent(accent)">
          <span class="theme-picker__swatch" :style="{ background: getSwatch(accent) }" />
          {{ $t(`theme.accents.${accent}`) }}
        </button>
        <input
          v-if="isAccentActive('custom')"
          v-model="customColorValue"
          type="color"
          class="theme-picker__color"
          :aria-label="$t('theme.accents.pick')" />
      </div>
    </fieldset>

    <fieldset class="theme-picker__group">
      <legend class="theme-picker__legend">{{ $t('theme.picker.playerBar') }}</legend>
      <div class="theme-picker__chips">
        <button
          v-for="isFloating in [false, true]"
          :key="String(isFloating)"
          type="button"
          class="theme-picker__chip theme-picker__bar"
          :class="{ 'theme-picker__chip--active': layoutStore.isPlayerFloating === isFloating }"
          :aria-pressed="layoutStore.isPlayerFloating === isFloating"
          @click="layoutStore.isPlayerFloating = isFloating">
          {{ $t(isFloating ? 'theme.picker.floating' : 'theme.picker.fullWidth') }}
        </button>
      </div>
    </fieldset>

    <div class="theme-picker__panels">
      <fieldset class="theme-picker__group">
        <legend class="theme-picker__legend">{{ $t('theme.picker.sidebar') }}</legend>
        <div class="theme-picker__chips">
          <button
            v-for="isWide in [true, false]"
            :key="String(isWide)"
            type="button"
            class="theme-picker__chip"
            :class="{ 'theme-picker__chip--active': layoutStore.isSidebarExpanded === isWide }"
            :aria-pressed="layoutStore.isSidebarExpanded === isWide"
            @click="setSidebarWide(isWide)">
            {{ $t(isWide ? 'theme.picker.wide' : 'theme.picker.narrow') }}
          </button>
        </div>
      </fieldset>

      <fieldset class="theme-picker__group">
        <legend class="theme-picker__legend">{{ $t('theme.picker.queue') }}</legend>
        <div class="theme-picker__chips">
          <button
            v-for="isVisible in [true, false]"
            :key="String(isVisible)"
            type="button"
            class="theme-picker__chip"
            :class="{ 'theme-picker__chip--active': isQueueVisible === isVisible }"
            :aria-pressed="isQueueVisible === isVisible"
            @click="setQueueVisible(isVisible)">
            {{ $t(isVisible ? 'theme.picker.visible' : 'theme.picker.hidden') }}
          </button>
        </div>
      </fieldset>
    </div>
  </div>
</template>

<style scoped lang="scss">
.theme-picker {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);

  &__pages,
  &__chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  &__pages-label {
    margin-right: var(--space-2);
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
  }

  &__group {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  &__panels {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-8) var(--space-3);
  }

  &__legend {
    margin-bottom: var(--space-3);
    padding: 0;
    font-family: var(--font-heading);
    font-size: var(--text-lg);
    font-weight: var(--font-weight-heading);
    color: var(--color-text-primary);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-3);

    &--decor {
      grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
    }

    &--layouts {
      grid-template-columns: repeat(4, minmax(0, 1fr));

      @container page (max-width: 720px) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  }

  &__chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-control);
    background: var(--color-surface-hover);
    color: var(--color-text-primary);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    cursor: pointer;

    &:hover {
      background: var(--color-surface-raised);
    }

    &--active,
    &--active:hover {
      background: var(--color-text-primary);
      color: var(--color-bg);
    }

    &:focus-visible {
      outline: 2px solid var(--color-text-primary);
      outline-offset: 2px;
    }
  }

  &__swatch {
    width: 16px;
    height: 16px;
    border: 1px solid var(--color-neutral);
    border-radius: 50%;
  }

  &__color {
    width: 40px;
    height: 40px;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
  }

  @container page (max-width: 620px) {
    &__pages {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    &__pages-label {
      grid-column: 1 / -1;
    }

    &__page {
      justify-content: center;
      padding: 0 var(--space-2);
      white-space: nowrap;
    }
  }

  @media (max-width: 768px) {
    &__pages,
    &__panels {
      display: none;
    }
  }

  @media (max-width: 600px) {
    &__grid {
      gap: var(--space-2);
    }

    &__grid--decor {
      grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
    }
  }
}
</style>
