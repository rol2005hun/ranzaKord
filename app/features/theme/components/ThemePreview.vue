<script setup lang="ts">
import { getContrastColor } from '@/utils/color';

import { resolveAccent } from '../utils/accent';

import type {
  AccentId,
  ActiveDecor,
  LayoutId,
  ThemeId,
  ThemePreviewPage
} from '../types/theme.types';

interface Props {
  theme: ThemeId;
  layout: LayoutId;
  page: ThemePreviewPage;
  accent: AccentId;
  decor?: ActiveDecor;
  customColor: string;
  coverColor?: string | null;
}

const props = withDefaults(defineProps<Props>(), { decor: 'none', coverColor: null });

const accentStyle = computed(() => {
  const { color, hero } = resolveAccent(props);
  return {
    '--color-primary': color,
    '--color-primary-foreground': getContrastColor(color),
    '--color-hero': hero
  };
});
</script>

<template>
  <div
    class="theme-preview"
    :class="[`theme-preview--${layout}`, `theme-preview--${decor}`]"
    :data-theme="theme"
    :style="accentStyle"
    aria-hidden="true">
    <div class="theme-preview__sidebar">
      <span v-for="item in 5" :key="item" class="theme-preview__nav" />
    </div>

    <div class="theme-preview__main">
      <template v-if="page === 'home'">
        <span class="theme-preview__banner" />
        <div class="theme-preview__cards">
          <span v-for="item in 8" :key="item" class="theme-preview__cover" />
        </div>
      </template>

      <template v-else-if="page === 'playlist'">
        <div class="theme-preview__hero">
          <span class="theme-preview__cover" />
          <span class="theme-preview__heading" />
        </div>
        <div v-for="item in 5" :key="item" class="theme-preview__row">
          <span class="theme-preview__thumb" />
          <span class="theme-preview__line" />
          <span class="theme-preview__line theme-preview__line--muted" />
        </div>
      </template>

      <div v-else class="theme-preview__now">
        <span class="theme-preview__cover" />
        <span class="theme-preview__heading" />
        <span class="theme-preview__line theme-preview__line--muted" />
      </div>
    </div>

    <div class="theme-preview__player">
      <span class="theme-preview__thumb" />
      <span class="theme-preview__progress" />
      <span class="theme-preview__play" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.theme-preview {
  --preview-radius: 2px;
  --preview-block: var(--color-border-hover);

  display: grid;
  grid-template: minmax(0, 1fr) 18% / 22% minmax(0, 1fr);
  width: 100%;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background: var(--color-bg);

  span {
    display: block;
    flex-shrink: 0;
  }

  &--cover {
    --preview-radius: 4px;
  }

  &--glass {
    --preview-radius: 5px;
    --preview-block: color-mix(in srgb, var(--color-text-primary) 34%, transparent);

    background:
      linear-gradient(color-mix(in srgb, var(--color-bg) 34%, transparent) 0 0),
      linear-gradient(120deg, #2f6fb5, #7a4bb0 50%, #b9583f);
  }

  &--glass &__sidebar,
  &--glass &__player {
    margin: 5px;
    border: 1px solid color-mix(in srgb, var(--color-text-primary) 40%, transparent);
    border-radius: 7px;
    background: color-mix(in srgb, var(--color-surface) 40%, transparent);
  }

  &--glass &__sidebar {
    margin-bottom: 0;
  }

  &--walker {
    --preview-radius: 0;
  }

  &__sidebar {
    display: flex;
    flex-direction: column;
    gap: 7%;
    padding: 12% 14%;
    padding-block: 10px;
  }

  &--studio &__sidebar {
    border-right: 1px solid var(--color-border);
  }

  &__nav {
    height: 4px;
    border-radius: var(--preview-radius);
    background: var(--color-border-hover);

    &:first-child {
      background: var(--color-text-secondary);
    }
  }

  &--walker &__nav:first-child {
    background: #ffde00;
  }

  &__main {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    padding: 8px;
    overflow: hidden;
  }

  &__banner,
  &__heading {
    width: 46%;
    height: 8px;
    border-radius: var(--preview-radius);
    background: var(--color-text-primary);
  }

  &--cover &__banner {
    width: 100%;
    height: 36%;
    background: var(--color-hero);
  }

  &--christmas &__banner,
  &--football &__banner,
  &--walker &__banner {
    width: 100%;
    height: 36%;
  }

  &--christmas &__banner {
    background: linear-gradient(transparent 76%, #ffffff 76%), #12392c;
  }

  &--football &__banner {
    background: repeating-linear-gradient(90deg, #1f7a4b 0 12px, #1a6b41 12px 24px);
  }

  &--walker &__banner {
    background: linear-gradient(115deg, #ffde00 58%, #1c1c1c 58%);
  }

  &__cards {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 5px;
  }

  &__cover {
    width: 100%;
    aspect-ratio: 1;
    border-radius: var(--preview-radius);
    background: var(--preview-block);
  }

  &__hero {
    display: flex;
    align-items: flex-end;
    gap: 6px;
    padding: 4px;
    border-radius: var(--preview-radius);

    .theme-preview__cover {
      width: 22%;
    }
  }

  &--cover &__hero {
    background: var(--color-hero);

    .theme-preview__heading {
      background: #ffffff;
    }
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 5px;
  }

  &--studio &__row {
    padding-bottom: 3px;
    border-bottom: 1px solid var(--color-border);
  }

  &__thumb {
    width: 7px;
    height: 7px;
    border-radius: var(--preview-radius);
    background: var(--preview-block);
  }

  &__line {
    width: 34%;
    height: 3px;
    border-radius: 2px;
    background: var(--color-text-primary);

    &--muted {
      width: 24%;
      background: var(--color-text-secondary);
      opacity: 0.6;
    }
  }

  &__now {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 100%;

    .theme-preview__cover {
      width: 34%;
    }
  }

  &__player {
    position: relative;
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 8px;
    border-top: 1px solid var(--color-border);
  }

  &--christmas &__player {
    border-top: 2px dotted #e0323c;
  }

  &--football &__player {
    border-top-color: #2c8a57;
    border-top-width: 2px;
  }

  &--walker &__player {
    border-top-color: #ffde00;
    border-top-width: 2px;
  }

  &__progress {
    flex: 1;
    height: 2px;
    background: linear-gradient(90deg, var(--color-primary) 40%, var(--color-border-hover) 40%);
  }

  &__play {
    order: -1;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--color-primary);
  }

  &--walker &__play {
    border-radius: 0;
  }
}
</style>
