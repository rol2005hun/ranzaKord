<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { SearchResult } from '../types/search.types';

interface Props {
  albums: SearchResult[];
  title: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'play' | 'navigate', album: SearchResult): void;
}>();

const trackRef = ref<HTMLElement | null>(null);
const canScrollLeft = ref(false);
const canScrollRight = ref(false);

function updateScrollButtons(): void {
  const el = trackRef.value;
  if (!el) return;
  canScrollLeft.value = el.scrollLeft > 4;
  canScrollRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
}

function scrollTrack(direction: 'left' | 'right'): void {
  const el = trackRef.value;
  if (!el) return;
  const amount = Math.max(el.clientWidth * 0.75, 220);
  el.scrollBy({
    left: direction === 'left' ? -amount : amount,
    behavior: 'smooth'
  });
}

watch(
  () => props.albums.length,
  () => {
    nextTick(updateScrollButtons);
  }
);

onMounted(() => {
  updateScrollButtons();
  nextTick(updateScrollButtons);
  window.addEventListener('resize', updateScrollButtons);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateScrollButtons);
});
</script>

<template>
  <section class="artist-discography">
    <div class="artist-discography__header">
      <h2 class="artist-discography__title">{{ title }}</h2>
      <div v-if="canScrollLeft || canScrollRight" class="artist-discography__controls">
        <button
          type="button"
          class="artist-discography__nav-btn"
          :disabled="!canScrollLeft"
          :aria-label="$t('search.artist.scrollLeft')"
          :data-tooltip="$t('search.artist.scrollLeft')"
          @click="scrollTrack('left')">
          <AppIcon name="ph:caret-left-bold" />
        </button>
        <button
          type="button"
          class="artist-discography__nav-btn"
          :disabled="!canScrollRight"
          :aria-label="$t('search.artist.scrollRight')"
          :data-tooltip="$t('search.artist.scrollRight')"
          @click="scrollTrack('right')">
          <AppIcon name="ph:caret-right-bold" />
        </button>
      </div>
    </div>
    <div ref="trackRef" class="artist-discography__track" @scroll="updateScrollButtons">
      <div
        v-for="album in albums"
        :key="album.id"
        class="artist-discography__card"
        @click="emit('navigate', album)">
        <div class="artist-discography__cover-wrap">
          <img
            v-if="album.thumbnailUrl"
            v-skeleton
            :src="resizeImageUrl(album.thumbnailUrl, IMAGE_SIZE.card)"
            :alt="album.title"
            referrerpolicy="no-referrer"
            loading="lazy"
            decoding="async"
            class="artist-discography__cover" />
          <div v-else class="artist-discography__cover artist-discography__cover--empty">
            <AppIcon name="ph:vinyl-record" />
          </div>
          <div class="artist-discography__overlay">
            <button
              type="button"
              class="artist-discography__play-btn"
              :aria-label="$t('player.play')"
              @click.stop="emit('play', album)">
              <AppIcon name="ph:play-fill" />
            </button>
          </div>
        </div>
        <p class="artist-discography__card-title">{{ album.title }}</p>
        <p class="artist-discography__card-type">
          {{ $t('search.list.album') }}
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.artist-discography {
  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 1rem;
  }

  &__title {
    font-size: 1.35rem;
    font-weight: 700;
    color: var(--color-text-primary);
    margin: 0;
  }

  &__controls {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  &__nav-btn {
    width: 32px;
    height: 32px;
    border-radius: var(--radius-play);
    border: 1px solid var(--color-border);
    background: var(--card-surface, var(--color-surface));
    color: var(--color-text-primary);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition:
      background-color 0.2s,
      border-color 0.2s,
      opacity 0.2s;

    &:hover:not(:disabled) {
      background: var(--color-surface-hover);
      border-color: var(--color-border-hover);
    }

    &:disabled {
      opacity: 0.35;
      cursor: default;
    }
  }

  &__track {
    display: flex;
    gap: 1rem;
    overflow-x: auto;
    scroll-behavior: smooth;
    scroll-snap-type: x proximity;
    padding-bottom: 0.25rem;
    scrollbar-width: none;
    -ms-overflow-style: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  &__card {
    flex: 0 0 156px;
    width: 156px;
    min-width: 156px;
    max-width: 156px;
    scroll-snap-align: start;
    cursor: pointer;
    transition: opacity 0.2s;

    &:hover {
      opacity: 0.9;

      .artist-discography__overlay {
        opacity: 1;
      }

      .artist-discography__play-btn {
        transform: translateY(0) scale(1);
      }
    }
  }

  &__cover-wrap {
    position: relative;
    width: 156px;
    height: 156px;
    border-radius: var(--radius-md);
    overflow: hidden;
    margin-bottom: 0.6rem;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35);
  }

  &__cover {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    transition: transform 0.3s ease;

    &--empty {
      background: var(--color-bg-elevated);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 3rem;
      color: var(--color-text-secondary);
    }
  }

  &__overlay {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.4);
    opacity: 0;
    transition: opacity 0.2s;
    display: flex;
    align-items: flex-end;
    padding: 0.75rem;
  }

  &__play-btn {
    width: 44px;
    height: 44px;
    border-radius: var(--radius-play);
    border: none;
    background: hsl(var(--color-primary-h) var(--color-primary-s) var(--color-primary-l));
    color: var(--color-primary-foreground);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.1rem;
    transform: translateY(8px) scale(0.85);
    transition:
      transform 0.2s ease,
      box-shadow 0.2s ease;
    box-shadow: 0 4px 12px
      hsl(var(--color-primary-h) var(--color-primary-s) var(--color-primary-l) / 0.5);
    margin-left: auto;

    &:hover {
      box-shadow: 0 6px 20px
        hsl(var(--color-primary-h) var(--color-primary-s) var(--color-primary-l) / 0.7);
    }
  }

  &__card-title {
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--color-text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin: 0 0 2px;
  }

  &__card-type {
    font-size: 0.75rem;
    color: var(--color-text-secondary);
    margin: 0;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
}
</style>
