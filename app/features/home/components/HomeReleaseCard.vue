<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import { formatReleaseAge } from '../utils/releaseAge';

import type { NewRelease } from '../types/home.types';

interface Props {
  release: NewRelease;
  isUnseen?: boolean;
  isLoading?: boolean;
}

const props = withDefaults(defineProps<Props>(), { isUnseen: false, isLoading: false });

const emit = defineEmits<{
  (e: 'play', release: NewRelease): void;
}>();

const { locale } = useI18n({ useScope: 'global' });
const player = usePlayer();
const playerStore = usePlayerStore();
const { primeTitlebarMeta } = useTitlebarMeta();

const albumPath = computed(() => `/album/${encodeURIComponent(props.release.id)}`);
const isCurrent = computed(
  () =>
    playerStore.playbackContext?.type === 'album' &&
    playerStore.playbackContext.sourceId === props.release.id
);
const isBusy = computed(() => props.isLoading || (isCurrent.value && player.isLoading.value));

function open(): void {
  primeTitlebarMeta(albumPath.value, {
    title: `${props.release.artist} - ${props.release.title}`,
    image: props.release.thumbnailUrl || undefined
  });
}

function play(): void {
  if (isCurrent.value) player.togglePlay();
  else emit('play', props.release);
}
</script>

<template>
  <article class="release-card" :class="{ 'release-card--active': isCurrent }">
    <div class="release-card__cover">
      <NuxtLink :to="albumPath" class="release-card__link" @click="open">
        <img
          v-skeleton
          :src="resizeImageUrl(release.thumbnailUrl, IMAGE_SIZE.card)"
          :alt="release.title"
          class="release-card__image"
          loading="lazy"
          decoding="async" />
      </NuxtLink>
      <button
        type="button"
        class="release-card__play"
        :aria-label="`${$t('home.play')}: ${release.title}`"
        @click="play">
        <AppSpinner v-if="isBusy" size="sm" />
        <AppIcon v-else-if="isCurrent && player.isPlaying.value" name="ph:pause-fill" />
        <AppIcon v-else name="ph:play-fill" />
      </button>
    </div>
    <NuxtLink :to="albumPath" class="release-card__title" @click="open">
      <span
        v-if="isUnseen"
        class="release-card__dot"
        role="img"
        :aria-label="$t('core.nav.new')"></span>
      <span class="release-card__name">{{ release.title }}</span>
    </NuxtLink>
    <p class="release-card__detail">
      <AppTrackArtists :track="release" />
      · {{ formatReleaseAge(release.releasedAt, locale) }}
    </p>
  </article>
</template>

<style scoped lang="scss">
.release-card {
  width: var(--slider-card-width, 170px);
  min-width: 0;

  &__cover {
    position: relative;
    aspect-ratio: 1;
    border-radius: var(--radius-md);
    background: var(--color-surface-hover);
  }

  &__link {
    display: block;
    height: 100%;
    overflow: hidden;
    border-radius: inherit;
  }

  &__image {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &__play {
    --spinner-color: var(--color-primary-foreground);

    position: absolute;
    right: var(--space-2);
    bottom: var(--space-2);
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: var(--radius-play);
    background: var(--color-primary);
    color: var(--color-primary-foreground);
    font-size: 1.125rem;
    box-shadow: var(--shadow-lg);
    cursor: pointer;

    &:hover {
      background: var(--color-primary-hover);
    }
  }

  &__title {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-top: var(--space-3);
    color: var(--color-text-primary);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    text-decoration: none;

    &:hover .release-card__name {
      text-decoration: underline;
    }
  }

  &__name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &--active &__name {
    color: var(--color-primary);
  }

  &__dot {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--color-primary);
  }

  &__detail {
    margin-top: 2px;
    overflow: hidden;
    color: var(--color-text-secondary);
    font-size: var(--text-xs);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
