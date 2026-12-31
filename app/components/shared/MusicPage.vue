<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';
import { retryImageOnError } from '@/utils/imageRetry';

interface Props {
  isLoading?: boolean;
  isError?: boolean;
  errorText?: string;
  title?: string;
  badge?: string;
  imageUrl?: string | null;
  roundedImage?: boolean;
  isListPlaying?: boolean;
  isListLoading?: boolean;
  disablePlayButton?: boolean;
  showPlayButton?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isLoading: false,
  isError: false,
  errorText: '',
  title: '',
  badge: '',
  imageUrl: null,
  roundedImage: false,
  isListPlaying: false,
  isListLoading: false,
  disablePlayButton: false,
  showPlayButton: true
});

const emit = defineEmits<{
  (e: 'play-all' | 'image-error'): void;
  (e: 'scroll', event: Event): void;
}>();

const headerRef = ref<HTMLElement | null>(null);
const isScrolled = ref(false);

function onContentScroll(event: Event): void {
  const el = event.target as HTMLElement;
  const headerHeight = headerRef.value ? headerRef.value.offsetHeight : 160;
  isScrolled.value = el.scrollTop >= headerHeight - 64;
  emit('scroll', event);
}

const hasImageError = ref(false);

watch(
  () => props.imageUrl,
  () => {
    hasImageError.value = false;
  }
);

function handleImageError(payload?: string | Event): void {
  if (!payload || typeof payload === 'string') {
    hasImageError.value = true;
    emit('image-error');
    return;
  }
  retryImageOnError(payload, () => {
    hasImageError.value = true;
    emit('image-error');
  });
}

const isMounted = ref(false);
onMounted(() => {
  isMounted.value = true;
});
</script>

<template>
  <div class="music-page">
    <h1 v-if="isLoading" class="music-page__sr-title">{{ props.title || 'Music' }}</h1>
    <div v-if="isLoading" class="music-page__skeleton" aria-hidden="true">
      <div class="music-page__skeleton-header">
        <div
          class="music-page__skeleton-cover app-skeleton"
          :class="{ 'music-page__skeleton-cover--rounded': roundedImage }"></div>
        <div class="music-page__skeleton-info">
          <div class="skeleton-line skeleton-line--badge app-skeleton"></div>
          <div class="skeleton-line skeleton-line--title app-skeleton"></div>
          <div class="skeleton-line skeleton-line--meta app-skeleton"></div>
        </div>
        <div v-if="$slots['skeleton-center-header']" class="music-page__skeleton-center-header">
          <slot name="skeleton-center-header" />
        </div>
        <div v-if="showPlayButton" class="music-page__skeleton-actions">
          <div class="skeleton-btn skeleton-btn--play app-skeleton"></div>
          <div class="skeleton-btn skeleton-btn--secondary app-skeleton"></div>
          <div class="skeleton-btn skeleton-btn--secondary app-skeleton"></div>
        </div>
      </div>
      <div class="music-page__skeleton-tracks">
        <slot name="skeleton-tracks">
          <div
            v-for="i in 6"
            :key="`sk-${i}`"
            class="music-page__track music-page__track--skeleton">
            <div class="music-page__track-num-wrapper">
              <div class="skeleton-line" style="width: 1rem; margin: 0"></div>
            </div>
            <div class="music-page__track-thumb skeleton-box"></div>
            <div class="music-page__track-text">
              <div class="skeleton-line skeleton-line--track-title"></div>
              <div class="skeleton-line skeleton-line--artist" style="margin-bottom: 0"></div>
            </div>
            <div class="music-page__track-duration">
              <div class="skeleton-line" style="width: 2rem; margin: 0"></div>
            </div>
          </div>
        </slot>
      </div>
    </div>

    <div v-else-if="isError" class="music-page__error">
      <AppIcon name="ph:warning-circle" class="music-page__error-icon" />
      <h1 class="music-page__error-title">{{ errorText || $t('core.musicDetail.error') }}</h1>
    </div>

    <div v-else class="music-page__body">
      <div
        class="music-page__sticky-bar"
        :class="{ 'music-page__sticky-bar--visible': isScrolled }">
        <div class="music-page__sticky-bar-bg"></div>
        <div class="music-page__sticky-bar-content">
          <div class="music-page__sticky-bar-left">
            <button
              v-if="showPlayButton"
              class="music-page__play-btn music-page__play-btn--small"
              :disabled="disablePlayButton"
              :aria-label="$t('player.play')"
              @click="emit('play-all')">
              <AppSpinner v-if="isListLoading" size="sm" />
              <AppIcon v-else-if="isMounted && isListPlaying" name="ph:pause-fill" />
              <AppIcon v-else name="ph:play-fill" />
            </button>
            <div class="music-page__sticky-bar-text">
              <span class="music-page__sticky-bar-title" data-allow-mismatch>
                {{ props.title }}
              </span>
              <span class="music-page__sticky-bar-subtitle">
                <slot name="sticky-subtitle"></slot>
              </span>
            </div>
          </div>
          <div class="music-page__sticky-bar-right">
            <slot name="sticky-actions"></slot>
          </div>
        </div>
      </div>

      <div class="music-page__scroll-area" tabindex="0" @scroll="onContentScroll">
        <div ref="headerRef" class="music-page__header">
          <div class="music-page__header-content">
            <div class="music-page__cover" :class="{ 'music-page__cover--rounded': roundedImage }">
              <NuxtImg
                v-if="imageUrl && !hasImageError"
                v-skeleton
                :src="resizeImageUrl(imageUrl, IMAGE_SIZE.card)"
                :alt="props.title || 'Cover'"
                width="240"
                height="240"
                format="webp"
                loading="eager"
                fetchpriority="high"
                referrerpolicy="no-referrer"
                data-managed-retry="true"
                preload
                @error="handleImageError" />
              <slot v-else name="fallback-icon">
                <AppIcon name="ph:music-notes" />
              </slot>
            </div>
            <div class="music-page__info">
              <div v-if="badge" class="music-page__badge">{{ badge }}</div>
              <h1 class="music-page__title" data-allow-mismatch>
                {{ props.title }}
                <slot name="title-badge" />
              </h1>
              <div v-if="$slots.meta" class="music-page__meta">
                <slot name="meta" />
              </div>
              <div v-if="$slots.description" class="music-page__description">
                <slot name="description" />
              </div>
            </div>

            <div v-if="$slots['center-header']" class="music-page__center-header">
              <slot name="center-header" />
            </div>

            <div class="music-page__actions">
              <button
                v-if="showPlayButton"
                class="music-page__play-btn"
                :disabled="disablePlayButton"
                :aria-label="$t('player.play')"
                @click="emit('play-all')">
                <AppSpinner v-if="isListLoading" size="sm" />
                <AppIcon v-else-if="isMounted && isListPlaying" name="ph:pause-fill" />
                <AppIcon v-else name="ph:play-fill" />
                {{ $t(isMounted && isListPlaying ? 'player.pause' : 'player.play') }}
              </button>
              <slot name="actions" />
            </div>
          </div>
        </div>

        <slot name="tracks" />
      </div>
    </div>
    <slot />
  </div>
</template>

<style scoped lang="scss">
.music-page {
  container-type: inline-size;
  container-name: music-page;
  position: absolute;
  inset: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  &__body {
    display: contents;
  }

  &__sr-title {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  &__skeleton {
    display: flex;
    flex-direction: column;
  }

  &__skeleton-header {
    display: grid;
    grid-template-areas:
      'cover info info'
      'cover actions search';
    grid-template-columns: auto auto minmax(0, 1fr);
    grid-template-rows: 1fr auto;
    column-gap: var(--space-8);
    row-gap: var(--space-5);
    align-items: end;
    margin: var(--space-6);
    padding: var(--hero-padding);

    @container (max-width: 1000px) {
      grid-template-areas:
        'cover info'
        'cover actions'
        'cover search';
      grid-template-columns: auto minmax(0, 1fr);
      grid-template-rows: 1fr auto auto;
      row-gap: var(--space-4);
    }

    @container (max-width: 768px) {
      grid-template-areas:
        'cover info info'
        'actions actions search';
      grid-template-columns: auto auto minmax(0, 1fr);
      grid-template-rows: 1fr auto;
      column-gap: var(--space-4);
      row-gap: var(--space-4);
      align-items: center;
    }

    @container (max-width: 768px) {
      margin: var(--space-4);
    }
  }

  &__skeleton-cover {
    grid-area: cover;
    width: var(--cover-size);
    height: var(--cover-size);
    border-radius: var(--radius-lg);
    flex-shrink: 0;

    &--rounded {
      border-radius: 50%;
    }

    @container (max-width: 768px) {
      width: 148px;
      height: 148px;
    }
  }

  &__skeleton-info {
    grid-area: info;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
  }

  &__skeleton-center-header {
    grid-area: search;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    align-self: center;
    min-width: 0;
  }

  &__skeleton-actions {
    grid-area: actions;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    flex-wrap: wrap;
  }

  &__skeleton-tracks {
    display: flex;
    flex-direction: column;
  }

  &__error {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 50vh;
    gap: var(--space-4);
    color: var(--color-text-secondary);
  }

  &__error-icon {
    font-size: 4rem;
    margin-bottom: var(--space-4);
  }

  &__error-title {
    font-size: var(--text-base);
    font-weight: var(--font-weight-normal);
    color: inherit;
    margin: 0;
  }

  &__header {
    position: relative;
    padding: var(--page-padding);
    padding-bottom: var(--space-6);
    flex-shrink: 0;

    @container (max-width: 768px) {
      padding: var(--page-padding);
      padding-bottom: var(--space-4);
    }

    &-content {
      display: grid;
      grid-template-areas:
        'cover info info'
        'cover actions search';
      grid-template-columns: auto auto minmax(0, 1fr);
      grid-template-rows: 1fr auto;
      column-gap: var(--space-8);
      row-gap: var(--space-5);
      align-items: end;
      padding: var(--hero-padding);
      border-radius: var(--radius-xl);
      background: var(--hero-background);
      color: var(--hero-foreground);

      @container (max-width: 1000px) {
        grid-template-areas:
          'cover info'
          'cover actions'
          'cover search';
        grid-template-columns: auto minmax(0, 1fr);
        grid-template-rows: 1fr auto auto;
        row-gap: var(--space-4);
      }

      @container (max-width: 768px) {
        grid-template-areas:
          'cover info'
          'actions actions'
          'search search';
        grid-template-columns: auto minmax(0, 1fr);
        grid-template-rows: auto;
        column-gap: var(--space-5);
        row-gap: var(--space-4);
        align-items: center;
        padding: min(var(--hero-padding), var(--space-5));
      }

      @container (max-width: 480px) {
        column-gap: var(--space-4);
      }
    }
  }

  &__scroll-area {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    display: flex;
    flex-direction: column;
    position: relative;
    padding-bottom: var(--space-3);
    --tracklist-sticky-top: 64px;

    &::before {
      content: '';
      display: block;
      flex-shrink: 0;
      height: var(--space-3);
    }

    @container (max-width: 768px) {
      padding: 0 0 var(--space-3);
    }
  }

  &__sticky-bar {
    position: absolute;
    top: 0;
    left: 0;
    right: 8px;
    z-index: 30;
    padding: 0 var(--space-6);
    height: 64px;
    opacity: 0;
    pointer-events: none;

    &--visible {
      opacity: 1;
      pointer-events: auto;
    }

    &-bg {
      position: absolute;
      inset: 0;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      background-color: color-mix(in srgb, var(--color-bg) 85%, transparent);
    }

    &-content {
      position: relative;
      z-index: 1;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-4);
    }

    &-left {
      display: flex;
      align-items: center;
      gap: var(--space-4);
      min-width: 0;
    }

    &-text {
      display: flex;
      flex-direction: column;
      justify-content: center;
      min-width: 0;
    }

    &-title {
      font-size: var(--text-base);
      font-weight: var(--font-weight-bold);
      color: var(--color-text-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    &-subtitle {
      font-size: var(--text-xs);
      color: var(--color-text-secondary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-top: 2px;
    }

    &-right {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      flex-shrink: 0;
    }
  }

  &__cover {
    grid-area: cover;
    width: var(--cover-size);
    height: var(--cover-size);
    border-radius: var(--radius-lg);
    flex-shrink: 0;
    overflow: hidden;
    background-color: var(--color-surface-raised);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 4.5rem;
    color: var(--color-text-secondary);

    &--rounded {
      border-radius: 50%;
    }

    @container (max-width: 768px) {
      width: 148px;
      height: 148px;
      font-size: 2.5rem;
    }

    @container (max-width: 480px) {
      width: 116px;
      height: 116px;
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    :deep(.app-icon) {
      font-size: 1em !important;
    }
  }

  &__info {
    --color-text-primary: var(--hero-foreground);
    --color-text-secondary: var(--hero-muted);

    grid-area: info;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;

    @container (max-width: 768px) {
      gap: var(--space-1);
    }
  }

  &__badge {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    color: var(--hero-muted);
  }

  &__title {
    font-size: min(var(--text-display), 7cqi);
    font-family: var(--font-heading);
    font-weight: var(--font-weight-heading);
    letter-spacing: var(--heading-spacing);
    color: inherit;
    line-height: 1.1;
    margin: 0;
    display: -webkit-box;
    line-clamp: 2;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    overflow-wrap: anywhere;
    padding-bottom: 0.06em;

    @container (max-width: 768px) {
      font-size: 2.25rem;
    }

    @container (max-width: 480px) {
      font-size: 1.75rem;
    }
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-sm);
    color: var(--hero-muted);
    flex-wrap: wrap;
  }

  &__description {
    font-size: var(--text-sm);
    color: var(--hero-muted);
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
    line-height: 1.4;
    max-width: 800px;
  }

  &__center-header {
    grid-area: search;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    align-self: center;
    min-width: 0;

    @container (max-width: 1000px) {
      justify-content: flex-start;
    }
  }

  &__actions {
    grid-area: actions;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-wrap: wrap;

    :deep([class*='__action-btn']),
    :deep([class*='download-btn']) {
      --color-text-primary: var(--hero-foreground);
      --color-text-secondary: var(--hero-foreground);
      --color-surface-hover: color-mix(in srgb, var(--hero-foreground) 14%, transparent);
    }
  }

  &__play-btn {
    gap: var(--space-3);
    height: 46px;
    padding: 0 var(--space-6);
    border-radius: var(--radius-control);
    background-color: var(--hero-button);
    color: var(--hero-button-foreground);
    --spinner-color: currentColor;
    border: none;
    display: flex;
    align-items: center;
    justify-content: center;
    font: inherit;
    font-weight: var(--font-weight-semibold);
    cursor: pointer;
    transition: all var(--transition-fast);
    flex-shrink: 0;

    :deep(.spinner) {
      color: currentColor;
    }

    &--small {
      width: 44px;
      height: 44px;
      padding: 0;
      border-radius: var(--radius-play);
      font-size: 1.375rem;
      background-color: var(--color-primary);
      color: var(--color-primary-foreground);
    }

    &:hover:not(:disabled) {
      opacity: 0.88;
    }

    &:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
  }

  &__track {
    display: grid;
    grid-template-columns: 48px 40px 1fr 60px 48px;
    align-items: center;
    padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-md);
    cursor: pointer;
    transition: background-color var(--transition-fast);
    gap: var(--space-3);
    box-sizing: border-box;

    &:hover {
      background-color: var(--color-surface-hover);
    }

    &--skeleton {
      cursor: default;

      &:hover {
        background-color: transparent;
      }
    }
  }

  &__track-num-wrapper {
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__track-thumb {
    width: 40px;
    height: 40px;
    border-radius: var(--radius-sm);
    background: var(--color-surface-hover);
    overflow: hidden;
    flex-shrink: 0;
  }

  &__track-text {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 2px;
    min-width: 0;
  }

  &__track-duration {
    display: flex;
    align-items: center;
    justify-content: flex-start;
  }

  .skeleton-box {
    background: linear-gradient(
      90deg,
      var(--skeleton-base) 25%,
      var(--skeleton-highlight) 50%,
      var(--skeleton-base) 75%
    );
    background-size: 200% 100%;
    animation: app-skeleton-loading var(--skeleton-duration) infinite linear;
  }

  .skeleton-line {
    background: linear-gradient(
      90deg,
      var(--skeleton-base) 25%,
      var(--skeleton-highlight) 50%,
      var(--skeleton-base) 75%
    );
    background-size: 200% 100%;
    height: 12px;
    border-radius: var(--radius-sm);
    animation: app-skeleton-loading var(--skeleton-duration) infinite linear;
    margin-bottom: var(--space-2);

    &--badge {
      width: 60px;
      height: 12px;
      margin-bottom: var(--space-1);
    }

    &--title {
      width: min(360px, 100%);
      height: 36px;
      margin-bottom: var(--space-1);

      @container (max-width: 768px) {
        width: 82%;
        height: 22px;
      }
    }

    &--meta {
      width: min(240px, 100%);
      height: 12px;
      margin-bottom: 0;

      @container (max-width: 768px) {
        width: 58%;
      }
    }

    &--track-title {
      width: min(140px, 100%);
      margin-bottom: 4px;
    }

    &--artist {
      width: min(90px, 70%);
      height: 10px;
    }
  }

  .skeleton-btn {
    border-radius: var(--radius-play);
    flex-shrink: 0;

    &--play {
      width: 56px;
      height: 56px;

      @container (max-width: 768px) {
        width: 44px;
        height: 44px;
      }
    }

    &--secondary {
      width: 44px;
      height: 44px;
      opacity: 0.65;

      @container (max-width: 768px) {
        width: 36px;
        height: 36px;
      }
    }
  }
}
</style>
