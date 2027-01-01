<script setup lang="ts">
import { isPlayable } from '@/features/search/utils/playable';
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { SearchResult, SearchResultArtist } from '@/features/search/types/search.types';

interface Props {
  result: SearchResult;
  variant?: 'row' | 'cover';
}
const props = withDefaults(defineProps<Props>(), { variant: 'row' });

const isRound = computed(() => ['artist', 'profile', 'channel'].includes(props.result.type));
const routeTo = computed(() => {
  if (props.result.type === 'artist') return `/artist/${props.result.id}`;
  if (props.result.type === 'channel') return `/artist/${props.result.id}?channel=1`;
  if (props.result.type === 'album') return `/album/${props.result.id}`;
  if (props.result.type === 'playlist') return `/playlist/${props.result.id}`;
  if (props.result.type === 'profile') return `/user/${props.result.id}`;
  return undefined;
});

const playerStore = usePlayerStore();
const canPlay = computed(() => isPlayable(props.result));
const isCurrentlyPlaying = computed(
  () => canPlay.value && playerStore.currentTrack?.videoId === props.result.id
);
const isPlaying = computed(() => isCurrentlyPlaying.value && playerStore.isPlaying);

const emit = defineEmits<{
  (e: 'play', result: SearchResult): void;
}>();

const SEPARATOR_RE = /,\s*|\s+feat\.\s+|\s+ft\.\s+|\s+&\s+/i;

const resolvedArtists = computed<SearchResultArtist[]>(() => {
  const result = props.result;
  if (result.artists && result.artists.length > 0) {
    return result.artists.map((a) => ({ ...a, name: formatArtistName(a.name) }));
  }
  if (!result.artist) return [];
  const parts = result.artist
    .split(SEPARATOR_RE)
    .map((s) => s.trim())
    .filter(Boolean);

  if (parts.length === 1 && result.artistId) {
    return [{ name: formatArtistName(parts[0] || ''), id: result.artistId }];
  }

  return parts.map((name) => ({ name: formatArtistName(name) }));
});

const hasBadge = computed(() => {
  if (!props.result?.type) return false;
  return ['song', 'video', 'artist', 'album', 'playlist', 'profile', 'channel'].includes(
    props.result.type
  );
});

const { primeTitlebarMeta } = useTitlebarMeta();

function primeNavigation(): void {
  if (!routeTo.value) return;
  const title =
    props.result.type === 'album' && props.result.artist
      ? `${props.result.artist} - ${props.result.title}`
      : props.result.title;
  primeTitlebarMeta(routeTo.value.split('?')[0] ?? '', {
    title,
    image: props.result.thumbnailUrl || undefined,
    rounded: isRound.value
  });
}
</script>

<template>
  <div class="top-result-card" :class="`top-result-card--${props.variant}`">
    <NuxtLink v-if="routeTo" :to="routeTo" class="top-result-card__inner" @click="primeNavigation">
      <div
        class="top-result-card__image-container"
        :class="{
          'top-result-card__image-container--artist': isRound,
          'top-result-card__image-container--active': isCurrentlyPlaying
        }">
        <NuxtImg
          v-if="props.result.thumbnailUrl"
          v-skeleton
          :src="resizeImageUrl(props.result.thumbnailUrl, IMAGE_SIZE.card)"
          :alt="props.result.title"
          width="226"
          height="226"
          format="webp"
          loading="eager"
          fetchpriority="high"
          referrerpolicy="no-referrer"
          preload />
        <AppIcon
          v-else
          :name="
            props.result.type === 'profile'
              ? 'ph:user-fill'
              : props.result.type === 'artist'
                ? 'ph:microphone-stage'
                : 'ph:music-notes-simple'
          " />
        <AppRankBadge :rank="props.result.rank" is-overlay class="top-result-card__rank" />
      </div>
      <div class="top-result-card__info">
        <h2 class="top-result-card__title" :class="{ 'text-primary': isCurrentlyPlaying }">
          <ClientOnly>
            <span>
              <AppIcon
                v-if="isPlaying"
                name="ph:speaker-high-fill"
                data-allow-mismatch
                style="margin-right: 4px; font-size: 1.1em; vertical-align: text-bottom" />
              <AppIcon
                v-else-if="isCurrentlyPlaying"
                name="ph:speaker-none-fill"
                data-allow-mismatch
                style="margin-right: 4px; font-size: 1.1em; vertical-align: text-bottom" />
            </span>
          </ClientOnly>
          {{ props.result.title }}
        </h2>
        <div class="top-result-card__meta">
          <span v-if="props.result.type !== 'artist'" class="top-result-card__artist">
            <template v-if="resolvedArtists.length > 0">
              <template v-for="(artist, index) in resolvedArtists" :key="index">
                <NuxtLink
                  :to="`/artist/${encodeURIComponent(artist.id || artist.name)}`"
                  class="artist-link"
                  @click.stop>
                  {{ artist.name }}
                </NuxtLink>
                <span v-if="index < resolvedArtists.length - 1">,&nbsp;</span>
              </template>
            </template>
            <template v-else>
              <NuxtLink
                v-if="props.result.artistId"
                :to="`/artist/${props.result.artistId}`"
                class="artist-link"
                @click.stop>
                {{ formatArtistName(props.result.artist!) }}
              </NuxtLink>
              <NuxtLink
                v-else-if="props.result.artist"
                :to="`/artist/${encodeURIComponent(props.result.artist)}`"
                class="artist-link"
                @click.stop>
                {{ formatArtistName(props.result.artist) }}
              </NuxtLink>
            </template>
          </span>
          <span v-if="hasBadge" class="top-result-card__badge">
            {{ $t(`search.badge.${props.result.type}`) }}
          </span>
        </div>
      </div>
    </NuxtLink>

    <div
      v-else
      class="top-result-card__inner"
      :class="{ 'top-result-card__inner--clickable': canPlay }"
      @click="canPlay && emit('play', props.result)">
      <div
        class="top-result-card__image-container"
        :class="{
          'top-result-card__image-container--artist': isRound,
          'top-result-card__image-container--active': isCurrentlyPlaying
        }">
        <NuxtImg
          v-if="props.result.thumbnailUrl"
          v-skeleton
          :src="resizeImageUrl(props.result.thumbnailUrl, IMAGE_SIZE.card)"
          :alt="props.result.title"
          width="226"
          height="226"
          format="webp"
          loading="eager"
          fetchpriority="high"
          referrerpolicy="no-referrer"
          preload />
        <AppIcon
          v-else
          :name="
            props.result.type === 'profile'
              ? 'ph:user-fill'
              : props.result.type === 'artist'
                ? 'ph:microphone-stage'
                : 'ph:music-notes-simple'
          " />
        <AppRankBadge :rank="props.result.rank" is-overlay class="top-result-card__rank" />
      </div>
      <div class="top-result-card__info">
        <h2 class="top-result-card__title" :class="{ 'text-primary': isCurrentlyPlaying }">
          <ClientOnly>
            <span>
              <AppIcon
                v-if="isPlaying"
                name="ph:speaker-high-fill"
                data-allow-mismatch
                style="margin-right: 4px; font-size: 1.1em; vertical-align: text-bottom" />
              <AppIcon
                v-else-if="isCurrentlyPlaying"
                name="ph:speaker-none-fill"
                data-allow-mismatch
                style="margin-right: 4px; font-size: 1.1em; vertical-align: text-bottom" />
            </span>
          </ClientOnly>
          {{ props.result.title }}
        </h2>
        <div class="top-result-card__meta">
          <span v-if="props.result.type !== 'artist'" class="top-result-card__artist">
            <template v-if="resolvedArtists.length > 0">
              <template v-for="(artist, index) in resolvedArtists" :key="index">
                <NuxtLink
                  :to="`/artist/${encodeURIComponent(artist.id || artist.name)}`"
                  class="artist-link"
                  @click.stop>
                  {{ artist.name }}
                </NuxtLink>
                <span v-if="index < resolvedArtists.length - 1">,&nbsp;</span>
              </template>
            </template>
            <template v-else>
              <NuxtLink
                v-if="props.result.artistId"
                :to="`/artist/${props.result.artistId}`"
                class="artist-link"
                @click.stop>
                {{ formatArtistName(props.result.artist!) }}
              </NuxtLink>
              <NuxtLink
                v-else-if="props.result.artist"
                :to="`/artist/${encodeURIComponent(props.result.artist)}`"
                class="artist-link"
                @click.stop>
                {{ formatArtistName(props.result.artist) }}
              </NuxtLink>
            </template>
          </span>
          <span v-if="hasBadge" class="top-result-card__badge">
            {{ $t(`search.badge.${props.result.type}`) }}
          </span>
        </div>
      </div>
      <button
        v-if="canPlay"
        class="top-result-card__play-btn"
        :aria-label="isPlaying ? $t('player.pause') : $t('player.play')"
        @click.stop="emit('play', props.result)">
        <ClientOnly>
          <AppSpinner v-if="isCurrentlyPlaying && playerStore.isLoading" size="sm" />
          <AppIcon v-else-if="isPlaying" name="ph:pause-fill" data-allow-mismatch />
          <AppIcon v-else name="ph:play-fill" data-allow-mismatch />
        </ClientOnly>
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.top-result-card {
  position: relative;
  min-width: 0;

  &:hover {
    .top-result-card__play-btn {
      opacity: 1;
      transform: translateY(0);
    }
  }

  &__inner {
    display: flex;
    align-items: center;
    gap: var(--space-5);
    text-decoration: none;
    color: inherit;
    height: 100%;

    &--clickable {
      cursor: pointer;
    }
  }

  &__image-container {
    position: relative;
    flex-shrink: 0;
    width: 112px;
    height: 112px;
    border-radius: var(--radius-md);
    background-color: var(--color-surface-raised);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 2rem;
    color: var(--color-text-secondary);

    &--artist {
      border-radius: 50%;
    }

    img {
      width: 100%;
      height: 100%;
      border-radius: inherit;
      object-fit: cover;
    }

    .top-result-card__rank {
      right: 3%;
      bottom: 3%;
      width: 1.4em;
      height: 1.4em;
      font-size: 1.25rem;
    }

    &--active {
      opacity: 0.6;
    }
  }

  &__info {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
  }

  &__title {
    font-size: 1.75rem;
    font-weight: var(--font-weight-heading);
    color: var(--color-text-primary);
    margin: 0;
    line-height: 1.2;
    display: -webkit-box;
    line-clamp: 2;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    word-break: break-word;

    @media (max-width: 768px) {
      font-size: 1.5rem;
    }
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  &__artist {
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }

  &__badge {
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }

  &--cover {
    .top-result-card__inner {
      flex-direction: column;
      align-items: stretch;
      gap: var(--space-3);
    }

    .top-result-card__image-container {
      width: 100%;
      height: auto;
      aspect-ratio: 1;
    }

    .top-result-card__title {
      display: block;
      font-family: inherit;
      font-size: var(--text-sm);
      font-weight: var(--font-weight-medium);
      letter-spacing: normal;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .top-result-card__meta {
      overflow: hidden;
      white-space: nowrap;
    }

    .top-result-card__artist {
      overflow: hidden;
      font-size: var(--text-xs);
      text-overflow: ellipsis;

      &:not(:empty) + .top-result-card__badge {
        display: none;
      }
    }

    .top-result-card__badge {
      font-size: var(--text-xs);
    }

    .top-result-card__play-btn {
      display: none;
    }
  }

  &__play-btn {
    flex-shrink: 0;
    margin-left: auto;
    width: 48px;
    height: 48px;
    border-radius: var(--radius-play);
    background-color: var(--color-primary);
    color: var(--color-primary-foreground, #ffffff);
    --spinner-color: var(--color-primary-foreground, #ffffff);
    border: none;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.5rem;
    cursor: pointer;
    opacity: 0;
    transform: translateY(8px);
    transition: all 0.3s ease;

    :deep(.spinner) {
      color: var(--color-primary-foreground, #ffffff);
    }

    &:hover {
      transform: scale(1.05) !important;
      background-color: var(--color-primary-hover);
    }

    @media (hover: none), (max-width: 768px) {
      opacity: 1;
      transform: translateY(0);
    }
  }
}

.text-primary {
  color: var(--color-primary) !important;
}

.artist-link {
  color: inherit;
  text-decoration: none;
  transition: color var(--transition-fast);

  &:hover {
    text-decoration: underline;
    color: var(--color-text-primary);
  }
}
</style>
