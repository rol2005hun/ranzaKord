<script setup lang="ts">
import type { WrappedSlideAlign, WrappedTitleSize } from '../../types/stats.types';

interface Props {
  title?: string;
  eyebrow?: string;
  text?: string;
  align?: WrappedSlideAlign;
  titleSize?: WrappedTitleSize;
  isAsideWide?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  title: undefined,
  eyebrow: undefined,
  text: undefined,
  align: 'center',
  titleSize: 'md',
  isAsideWide: false
});

const MIN_FITTED_LETTERS = 6;

const longestWord = computed<number>(() =>
  Math.max(MIN_FITTED_LETTERS, ...(props.title ?? '').split(/\s+/).map((word) => word.length))
);
</script>

<template>
  <section class="wrapped-slide" :class="`wrapped-slide--${align}`">
    <slot name="backdrop" />
    <div class="wrapped-slide__body" :class="{ 'wrapped-slide__body--split': $slots.aside }">
      <div class="wrapped-slide__main">
        <header class="wrapped-slide__head">
          <p v-if="eyebrow" class="wrapped-slide__text">{{ eyebrow }}</p>
          <h2
            v-if="title"
            class="wrapped-slide__title"
            :class="`wrapped-slide__title--${titleSize}`"
            :style="{ '--longest-word': longestWord }">
            {{ title }}
          </h2>
          <slot name="subtitle" />
          <p v-if="text" class="wrapped-slide__text">{{ text }}</p>
        </header>
        <slot />
      </div>
      <div
        v-if="$slots.aside"
        class="wrapped-slide__aside"
        :class="{ 'wrapped-slide__aside--wide': isAsideWide }">
        <slot name="aside" />
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.wrapped-slide {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;

  &__body {
    --aside-width: min(46cqw, 640px, 100cqh - 170px);
    --title-width: calc(100cqw - 144px);

    position: relative;
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    box-sizing: border-box;
    padding: 12px 72px 72px;
    overflow: hidden auto;
    scrollbar-width: none;

    &--split {
      display: grid;
      --title-width: calc(100cqw - 200px - var(--aside-width));

      grid-template-columns: minmax(0, 1fr) var(--aside-width);
      gap: 56px;
      align-items: safe center;
    }
  }

  &__main {
    display: flex;
    flex-direction: column;
    gap: 32px;
    min-width: 0;
  }

  &--center &__body:not(&__body--split) &__main {
    margin-block: auto;
  }

  &--between &__main {
    flex: 1;
    justify-content: space-between;
  }

  &--end &__main {
    margin-top: auto;
  }

  &__head {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  &__title {
    max-width: 17ch;
    margin: 0;
    font-weight: var(--font-weight-heading);
    letter-spacing: var(--heading-spacing);
    line-height: 1.04;
    text-wrap: balance;
    overflow-wrap: anywhere;

    &--md {
      font-size: clamp(34px, 4.4cqw, 64px);
    }

    &--lg {
      font-size: clamp(28px, var(--title-width) / (var(--longest-word) * 0.62), min(7cqw, 104px));
      line-height: 0.96;
    }

    &--xl {
      max-width: none;
      font-size: clamp(52px, 9.5cqw, 138px);
      line-height: 0.92;
    }
  }

  &__text {
    max-width: 36ch;
    margin: 0;
    font-size: clamp(17px, 1.5cqw, 21px);
    line-height: 1.45;
  }

  &__aside {
    min-width: 0;
  }
}

@container wrapped (max-width: 1100px) {
  .wrapped-slide__body {
    --aside-width: min(46cqw, 100cqh - 200px);

    margin-bottom: 96px;
    padding-bottom: 0;
  }
}

@container wrapped (max-width: 700px) {
  .wrapped-slide {
    &__body {
      --title-width: calc(100cqw - 48px);

      margin-bottom: calc(96px + var(--safe-area-bottom, 0px));
      padding: 12px 24px 0;

      &--split {
        display: flex;
        flex-direction: column;
        justify-content: flex-start;
        align-items: stretch;
        gap: 24px;
      }
    }

    &__aside {
      order: -1;
    }

    &__main {
      gap: 24px;
    }

    &__title--md {
      font-size: 36px;
    }

    &__title--lg {
      font-size: clamp(28px, var(--title-width) / (var(--longest-word) * 0.62), 44px);
    }
  }
}

@container wrapped (max-width: 700px) and (max-height: 700px) {
  .wrapped-slide__aside:not(.wrapped-slide__aside--wide) {
    flex-shrink: 0;
    width: min(100%, 27cqh);
    margin-inline: auto;
  }
}

@container wrapped (max-height: 700px) {
  .wrapped-slide {
    &__main {
      gap: 16px;
    }

    &__head {
      gap: 8px;
    }
  }
}
</style>
