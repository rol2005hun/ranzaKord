<script setup lang="ts">
import { THEME_OPTIONS } from '../composables/useTheme';
import { useThemeStore } from '../stores/useThemeStore';

import type { ThemePreviewPage } from '../types/theme.types';

import ThemePreview from './ThemePreview.vue';

const themeStore = useThemeStore();

const previewPages: ThemePreviewPage[] = ['home', 'playlist', 'player'];
const previewPage = ref<ThemePreviewPage>('home');

const themeGroups = [
  { id: 'darkThemes', themes: THEME_OPTIONS.filter(({ dark }) => dark) },
  { id: 'lightThemes', themes: THEME_OPTIONS.filter(({ dark }) => !dark) }
];
</script>

<template>
  <div class="theme-picker">
    <div class="theme-picker__header">
      <div>
        <h3 class="theme-picker__title">{{ $t('settings.appearance.theme.title') }}</h3>
        <p class="theme-picker__description">{{ $t('settings.appearance.theme.description') }}</p>
      </div>
      <div class="theme-picker__pages" role="group" :aria-label="$t('theme.picker.preview')">
        <button
          v-for="page in previewPages"
          :key="page"
          type="button"
          class="theme-picker__page"
          :class="{ 'theme-picker__page--active': previewPage === page }"
          :aria-pressed="previewPage === page"
          @click="previewPage = page">
          {{ $t(`theme.picker.pages.${page}`) }}
        </button>
      </div>
    </div>

    <fieldset v-for="group in themeGroups" :key="group.id" class="theme-picker__group">
      <legend class="theme-picker__legend">{{ $t(`theme.picker.${group.id}`) }}</legend>
      <div class="theme-picker__grid">
        <label
          v-for="theme in group.themes"
          :key="theme.id"
          class="theme-picker__option"
          :class="{ 'theme-picker__option--active': themeStore.themeId === theme.id }">
          <input
            class="theme-picker__input"
            type="radio"
            name="app-theme"
            :value="theme.id"
            :checked="themeStore.themeId === theme.id"
            @change="themeStore.setTheme(theme.id)" />
          <span class="theme-picker__frame" :class="`theme-picker__frame--${theme.id}`">
            <ThemePreview
              :theme="theme.id"
              :page="previewPage"
              :custom-color="themeStore.customColors[theme.id]" />
          </span>
          <span class="theme-picker__name">
            {{ $t(`theme.${theme.id}`) }}
            <AppIcon
              v-if="themeStore.themeId === theme.id"
              name="ph:check-circle-fill"
              class="theme-picker__check" />
          </span>
        </label>
      </div>
    </fieldset>
  </div>
</template>

<style scoped lang="scss">
.theme-picker {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  padding: var(--space-6);

  @media (max-width: 600px) {
    padding: var(--space-4);
  }

  &__header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
  }

  &__title {
    margin: 0 0 var(--space-1);
    font-size: var(--text-base);
    font-weight: var(--font-weight-semibold);
    color: var(--color-text-primary);
  }

  &__description {
    margin: 0;
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
  }

  &__pages {
    display: flex;
    gap: 2px;
    padding: 3px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-bg);
  }

  &__page {
    padding: var(--space-1) var(--space-3);
    border: none;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    cursor: pointer;

    &:hover {
      color: var(--color-text-primary);
    }

    &--active {
      background: var(--color-surface-raised);
      color: var(--color-text-primary);
    }
  }

  &__group {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: none;
  }

  &__legend {
    margin-bottom: var(--space-3);
    padding: 0;
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
    gap: var(--space-4);

    @media (max-width: 600px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-3);
    }
  }

  &__option {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
    cursor: pointer;
  }

  &__input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }

  &__frame {
    display: block;
    overflow: hidden;
    border-radius: 12px;
    box-shadow: 0 0 0 1px var(--color-border);
    transition: box-shadow var(--transition-fast);

    &--walker {
      border-radius: 0;
    }
  }

  &__option:hover &__frame {
    box-shadow: 0 0 0 2px var(--color-border-hover);
  }

  &__option--active &__frame,
  &__option--active:hover &__frame {
    box-shadow: 0 0 0 2px var(--color-primary);
  }

  &__input:focus-visible + &__frame {
    outline: 2px solid var(--color-text-primary);
    outline-offset: 4px;
  }

  &__name {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 1.25rem;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    color: var(--color-text-primary);
  }

  &__check {
    flex-shrink: 0;
    font-size: var(--text-lg);
    color: var(--color-primary);
  }
}
</style>
