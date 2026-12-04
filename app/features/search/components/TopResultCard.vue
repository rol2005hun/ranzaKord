<script setup lang="ts">
import type { SearchResult } from '../types/search.types';

interface Props {
  result: SearchResult;
}
const props = defineProps<Props>();

const isArtist = computed(() => props.result.type === 'artist');
const routeTo = computed(() => {
  if (props.result.type === 'artist') return `/artist/${props.result.id}`;
  if (props.result.type === 'album') return `/album/${props.result.id}`;
  if (props.result.type === 'playlist') return `/playlist/${props.result.id}`;
  if (props.result.type === 'profile') return `/user/${props.result.id}`;
  return undefined;
});

const playerStore = usePlayerStore();
const isCurrentlyPlaying = computed(
  () => props.result.type === 'song' && playerStore.currentTrack?.videoId === props.result.id
);
const isPlaying = computed(() => isCurrentlyPlaying.value && playerStore.isPlaying);

const emit = defineEmits<{
  (e: 'play', result: SearchResult): void;
}>();

function resolveArtists(result: SearchResult): { name: string; id?: string }[] {
  if (result.artists && result.artists.length > 0) {
    return result.artists.map((a) => ({ ...a, name: formatArtistName(a.name) }));
  }
  if (!result.artist) return [];
  const separatorRe = /,\s*|\s+feat\.\s+|\s+ft\.\s+|\s+&\s+/i;
  const parts = result.artist
    .split(separatorRe)
    .map((s) => s.trim())
    .filter(Boolean);

  if (parts.length === 1 && result.artistId) {
    return [{ name: formatArtistName(parts[0] || ''), id: result.artistId }];
  }

  return parts.map((name) => ({ name: formatArtistName(name) }));
}

const hasBadge = computed(() => {
  if (!props.result?.type) return false;
  return ['song', 'artist', 'album', 'playlist', 'profile'].includes(props.result.type);
});

const { primeTitlebarMeta } = useTitlebarMeta();

function primeNavigation(): void {
  if (!routeTo.value) return;
  const title =
    props.result.type === 'album' && props.result.artist
      ? `${props.result.artist} - ${props.result.title}`
      : props.result.title;
  primeTitlebarMeta(routeTo.value, {
    title,
    image: props.result.thumbnailUrl || undefined,
    rounded: props.result.type === 'artist' || props.result.type === 'profile'
  });
}
</script>

<template>
  <div class="top-result-card">
    <NuxtLink v-if="routeTo" :to="routeTo" class="top-result-card__inner" @click="primeNavigation">
      <div
        class="top-result-card__image-container"
        :class="{
          'top-result-card__image-container--artist': isArtist,
          'top-result-card__image-container--active': isCurrentlyPlaying
        }">
        <NuxtImg
          v-if="props.result.thumbnailUrl"
          :src="props.result.thumbnailUrl"
          :alt="props.result.title"
          width="92"
          height="92"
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
            <template v-if="resolveArtists(props.result).length > 0">
              <template v-for="(artist, index) in resolveArtists(props.result)" :key="index">
                <NuxtLink
                  :to="`/artist/${encodeURIComponent(artist.id || artist.name)}`"
                  class="artist-link"
                  @click.stop>
                  {{ artist.name }}
                </NuxtLink>
                <span v-if="index < resolveArtists(props.result).length - 1">,&nbsp;</span>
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
      :class="{ 'top-result-card__inner--clickable': props.result.type === 'song' }"
      @click="props.result.type === 'song' && emit('play', props.result)">
      <div
        class="top-result-card__image-container"
        :class="{
          'top-result-card__image-container--artist': isArtist,
          'top-result-card__image-container--active': isCurrentlyPlaying
        }">
        <NuxtImg
          v-if="props.result.thumbnailUrl"
          :src="props.result.thumbnailUrl"
          :alt="props.result.title"
          width="92"
          height="92"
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
            <template v-if="resolveArtists(props.result).length > 0">
              <template v-for="(artist, index) in resolveArtists(props.result)" :key="index">
                <NuxtLink
                  :to="`/artist/${encodeURIComponent(artist.id || artist.name)}`"
                  class="artist-link"
                  @click.stop>
                  {{ artist.name }}
                </NuxtLink>
                <span v-if="index < resolveArtists(props.result).length - 1">,&nbsp;</span>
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
        v-if="props.result.type === 'song'"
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
  background-color: var(--color-surface);
  border-radius: var(--radius-md);
  transition: background-color var(--transition-fast);
  padding: var(--space-4);
  position: relative;
  overflow: hidden;

  &:hover {
    background-color: var(--color-surface-hover);

    .top-result-card__play-btn {
      opacity: 1;
      transform: translateY(0);
    }
  }

  &__inner {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    text-decoration: none;
    color: inherit;
    height: 100%;

    &--clickable {
      cursor: pointer;
    }
  }

  &__image-container {
    width: 92px;
    height: 92px;
    border-radius: var(--radius-sm);
    overflow: hidden;
    background-color: var(--color-surface-raised);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 2rem;
    color: var(--color-text-secondary);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);

    &--artist {
      border-radius: 50%;
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    &--active {
      opacity: 0.6;
    }
  }

  &__info {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding-right: calc(48px + var(--space-2)); /* Reserve space for play button */
  }

  &__title {
    font-size: 2rem;
    font-weight: var(--font-weight-bold);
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
    background-color: var(--color-surface-raised);
    color: var(--color-text-primary);
    padding: 2px 8px;
    border-radius: 12px;
    font-size: 11px;
    text-transform: uppercase;
    font-weight: var(--font-weight-bold);
    letter-spacing: 0.05em;
  }

  &__play-btn {
    position: absolute;
    bottom: var(--space-4);
    right: var(--space-4);
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background-color: var(--color-primary);
    color: var(--color-primary-foreground, #ffffff);
    --spinner-color: var(--color-primary-foreground, #ffffff);
    border: none;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.5rem;
    cursor: pointer;
    box-shadow: 0 8px 8px rgba(0, 0, 0, 0.3);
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
