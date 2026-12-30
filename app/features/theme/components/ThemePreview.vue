<script setup lang="ts">
import { getContrastColor } from '@/utils/color';

import type { ThemeId, ThemePreviewPage } from '../types/theme.types';

interface Props {
  theme: ThemeId;
  page: ThemePreviewPage;
  customColor?: string;
}

const props = withDefaults(defineProps<Props>(), { customColor: '' });

const colorOverride = computed(() =>
  props.customColor
    ? {
        '--color-primary': props.customColor,
        '--color-primary-foreground': getContrastColor(props.customColor)
      }
    : undefined
);
</script>

<template>
  <div class="theme-preview" :data-theme="theme" :style="colorOverride" aria-hidden="true">
    <div class="theme-preview__sidebar">
      <span class="theme-preview__logo" />
      <span v-for="item in 3" :key="item" class="theme-preview__nav" />
    </div>

    <div class="theme-preview__main">
      <div class="theme-preview__search" />

      <div v-if="page === 'home'" class="theme-preview__page">
        <span class="theme-preview__heading" />
        <div class="theme-preview__cards">
          <div v-for="item in 3" :key="item" class="theme-preview__card">
            <span class="theme-preview__cover" />
            <span class="theme-preview__line" />
            <span class="theme-preview__line theme-preview__line--muted" />
          </div>
        </div>
      </div>

      <div v-else-if="page === 'playlist'" class="theme-preview__page">
        <div class="theme-preview__hero">
          <span class="theme-preview__cover" />
          <div class="theme-preview__lines">
            <span class="theme-preview__heading" />
            <span class="theme-preview__line theme-preview__line--muted" />
          </div>
          <span class="theme-preview__play" />
        </div>
        <div v-for="item in 3" :key="item" class="theme-preview__row">
          <span class="theme-preview__thumb" />
          <span class="theme-preview__line" />
          <span class="theme-preview__line theme-preview__line--muted" />
        </div>
      </div>

      <div v-else class="theme-preview__page theme-preview__page--player">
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
  display: grid;
  grid-template-rows: minmax(0, 1fr) 18%;
  grid-template-columns: 12% minmax(0, 1fr);
  width: 100%;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background: var(--color-bg);

  span {
    display: block;
    flex-shrink: 0;
  }

  &__sidebar {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding-top: 8px;
    border-right: 1px solid var(--color-border);
    background: var(--color-surface);
  }

  &__logo {
    width: 9px;
    height: 9px;
    margin-bottom: 3px;
    border-radius: 50%;
    background: var(--color-primary);
  }

  &__nav {
    width: 9px;
    height: 3px;
    border-radius: 2px;
    background: var(--color-text-secondary);
    opacity: 0.6;

    &:nth-child(2) {
      background: var(--color-primary);
      opacity: 1;
    }
  }

  &__main {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    padding: 7px 9px;
    overflow: hidden;
  }

  &__search {
    flex-shrink: 0;
    width: 55%;
    height: 8px;
    border: 1px solid var(--color-border);
    border-radius: 4px;
    background: var(--color-surface);
  }

  &__page {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 6px;
    min-height: 0;

    &--player {
      align-items: center;
      justify-content: center;
      gap: 5px;

      .theme-preview__cover {
        width: 34%;
      }
    }
  }

  &__heading {
    width: 42%;
    height: 6px;
    border-radius: 3px;
    background: var(--color-text-primary);
  }

  &__cards {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }

  &__card {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 4px;
    border: 1px solid var(--color-border);
    border-radius: 5px;
    background: var(--color-surface);
  }

  &__cover {
    width: 100%;
    aspect-ratio: 1;
    border-radius: 4px;
    background: linear-gradient(135deg, var(--color-primary), var(--color-surface-raised));
  }

  &__line {
    width: 80%;
    height: 3px;
    border-radius: 2px;
    background: var(--color-text-primary);

    &--muted {
      width: 50%;
      background: var(--color-text-secondary);
      opacity: 0.7;
    }
  }

  &__hero {
    display: flex;
    align-items: center;
    gap: 6px;

    .theme-preview__cover {
      width: 26px;
    }
  }

  &__lines {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4px;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 6px;

    .theme-preview__line {
      width: 38%;

      &--muted {
        width: 14%;
        margin-left: auto;
      }
    }
  }

  &__thumb {
    width: 10px;
    height: 10px;
    border-radius: 2px;
    background: var(--color-surface-raised);
    box-shadow: inset 0 0 0 1px var(--color-border);
  }

  &__player {
    display: flex;
    grid-column: 1 / -1;
    align-items: center;
    gap: 8px;
    padding: 0 8px;
    border-top: 1px solid var(--color-border);
    background: var(--color-surface);
  }

  &__progress {
    flex: 1;
    height: 3px;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--color-primary) 40%, var(--color-surface-raised) 40%);
  }

  &__play {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--color-primary-foreground);
    box-shadow: inset 0 0 0 4px var(--color-primary);
  }

  &[data-theme='walker'],
  &[data-theme='walker'] * {
    border-radius: 0;
  }

  &[data-theme='christmas'] {
    .theme-preview__main {
      background-image:
        radial-gradient(circle, rgb(255 255 255 / 0.75) 1px, transparent 1.5px),
        radial-gradient(circle, rgb(255 255 255 / 0.4) 1px, transparent 1.5px);
      background-position:
        6px 4px,
        20px 17px;
      background-size:
        37px 31px,
        29px 41px;
    }

    .theme-preview__player {
      border-top: 2px solid var(--color-text-primary);
    }
  }

  &[data-theme='future'] {
    background:
      radial-gradient(
        ellipse 75% 65% at 15% 0%,
        color-mix(in srgb, var(--color-primary) 32%, transparent),
        transparent 70%
      ),
      radial-gradient(
        ellipse 60% 55% at 95% 90%,
        hsl(calc(var(--color-primary-h) + 52) 85% 55% / 0.24),
        transparent 70%
      ),
      var(--color-bg);

    .theme-preview__search {
      align-self: center;
      width: 45%;
      background: rgb(255 255 255 / 0.05);
    }

    .theme-preview__nav:nth-child(2) {
      box-shadow: 0 0 6px 1px var(--color-primary);
    }

    .theme-preview__card,
    .theme-preview__hero {
      border: 1px solid var(--future-glass-border-strong);
      border-radius: 8px;
      background: var(--future-card-bg);
      box-shadow: var(--future-specular);
    }

    .theme-preview__hero {
      padding: 5px;
    }

    .theme-preview__cover {
      border-radius: 6px;
      box-shadow: 0 0 10px color-mix(in srgb, var(--color-primary) 35%, transparent);
    }

    .theme-preview__progress {
      box-shadow: 0 0 6px color-mix(in srgb, var(--color-primary) 40%, transparent);
    }
  }
}
</style>
