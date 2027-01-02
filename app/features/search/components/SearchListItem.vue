<script setup lang="ts">
import { isPlayable } from '@/features/search/utils/playable';
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { Track } from '@/features/player/types/player.types';
import type { SearchResult } from '@/features/search/types/search.types';

import SearchTrackMenu from './SearchTrackMenu.vue';

interface Props {
  track: SearchResult;
}

const props = defineProps<Props>();

const { playTrack } = usePlayer();
const playlistsStore = usePlaylistsStore();
const playerStore = usePlayerStore();
const router = useRouter();

const showAddToPlaylist = ref(false);
const addBtnRef = ref<HTMLElement | null>(null);
const isMenuOpen = ref(false);
const menuBtnRef = ref<HTMLElement | null>(null);
const canPlay = computed(() => isPlayable(props.track));
const isInAnyPlaylist = computed(
  () => canPlay.value && playlistsStore.isTrackInAnyPlaylist(props.track.id)
);

const isCurrentlyPlaying = computed(
  () => canPlay.value && playerStore.currentTrack?.videoId === props.track.id
);
const isPlaying = computed(() => isCurrentlyPlaying.value && playerStore.isPlaying);
const fallbackIcon = computed(() => {
  if (props.track.type === 'profile') return 'ph:user-fill';
  if (props.track.type === 'artist') return 'ph:microphone-stage';
  if (props.track.type === 'album') return 'ph:vinyl-record';
  return 'ph:music-notes-simple';
});

const emit = defineEmits<{
  (e: 'click'): void;
}>();

const { primeTitlebarMeta } = useTitlebarMeta();

const typeKey = computed(() => {
  const { type } = props.track;
  const isListed = ['song', 'video', 'artist', 'album'].includes(type);
  return `search.${isListed ? 'list' : 'badge'}.${type}`;
});
const hasArtists = computed(
  () =>
    (canPlay.value || props.track.type === 'album' || props.track.type === 'playlist') &&
    getTrackArtists(props.track).length > 0
);

const playerTrack = computed<Track>(() => ({
  videoId: props.track.id,
  title: props.track.title,
  artist: props.track.artist,
  artists: props.track.artists,
  artistId: props.track.artistId,
  thumbnailUrl: props.track.thumbnailUrl,
  durationSeconds: props.track.durationSeconds || 0
}));

function toggleMenu(): void {
  showAddToPlaylist.value = false;
  isMenuOpen.value = !isMenuOpen.value;
}

function onClick() {
  emit('click');
  if (canPlay.value) {
    playTrack(playerTrack.value);
  } else if (props.track.type === 'artist') {
    const path = `/artist/${props.track.id}`;
    primeTitlebarMeta(path, {
      title: props.track.title,
      image: props.track.thumbnailUrl || undefined,
      icon: 'ph:microphone-stage',
      rounded: true
    });
    router.push(path);
  } else if (props.track.type === 'album') {
    const path = `/album/${props.track.id}`;
    primeTitlebarMeta(path, {
      title: props.track.artist
        ? `${props.track.artist} - ${props.track.title}`
        : props.track.title,
      image: props.track.thumbnailUrl || undefined,
      icon: 'ph:vinyl-record',
      rounded: false
    });
    router.push(path);
  } else if (props.track.type === 'playlist') {
    const path = `/playlist/${props.track.id}`;
    primeTitlebarMeta(path, {
      title: props.track.title,
      image: props.track.thumbnailUrl || undefined,
      icon: 'ph:music-notes-fill',
      rounded: false
    });
    router.push(path);
  } else if (props.track.type === 'profile') {
    const path = `/user/${props.track.id}`;
    primeTitlebarMeta(path, {
      title: props.track.title,
      image: props.track.thumbnailUrl || undefined,
      icon: 'ph:user-circle',
      rounded: true
    });
    router.push(path);
  }
}
</script>

<template>
  <div
    class="search-list-item"
    :class="{
      'search-list-item--artist': track.type === 'artist' || track.type === 'profile',
      'search-list-item--active': isCurrentlyPlaying,
      'search-list-item--menu-open': showAddToPlaylist || isMenuOpen
    }"
    @click="onClick">
    <div class="search-list-item__thumb">
      <img
        v-if="track.thumbnailUrl"
        v-skeleton
        :src="resizeImageUrl(track.thumbnailUrl, IMAGE_SIZE.thumb)"
        :alt="track.title"
        referrerpolicy="no-referrer"
        loading="lazy"
        decoding="async" />
      <AppIcon v-else :name="fallbackIcon" />
      <div
        v-if="canPlay"
        class="search-list-item__overlay"
        :class="{ 'search-list-item__overlay--active': isCurrentlyPlaying }">
        <AppIcon v-if="isPlaying" name="ph:pause-fill" />
        <AppIcon v-else name="ph:play-fill" />
      </div>
      <AppRankBadge :rank="track.rank" is-overlay />
    </div>

    <div class="search-list-item__info">
      <h3 class="search-list-item__title" :class="{ 'text-primary': isCurrentlyPlaying }">
        <AppIcon
          v-if="isPlaying"
          name="ph:speaker-high-fill"
          style="margin-right: 4px; font-size: 1.1em; vertical-align: text-bottom" />
        <AppIcon
          v-else-if="isCurrentlyPlaying"
          name="ph:speaker-none-fill"
          style="margin-right: 4px; font-size: 1.1em; vertical-align: text-bottom" />
        {{ track.title }}
      </h3>
      <p class="search-list-item__subtitle">
        {{ $t(typeKey) }}
        <template v-if="hasArtists">
          •
          <AppTrackArtists :track="track" />
        </template>
      </p>
    </div>

    <RoomAddButton
      v-if="canPlay"
      :track="{
        videoId: track.id,
        title: track.title,
        artist: track.artist,
        thumbnailUrl: track.thumbnailUrl,
        durationSeconds: track.durationSeconds || 0
      }" />

    <div v-if="canPlay" class="search-list-item__actions">
      <button
        ref="menuBtnRef"
        class="search-list-item__action"
        :aria-label="$t('search.list.options')"
        :aria-expanded="isMenuOpen"
        @click.stop="toggleMenu">
        <AppIcon name="ph:dots-three-bold" />
      </button>
      <button
        ref="addBtnRef"
        class="search-list-item__action"
        :aria-label="$t('search.list.addToPlaylist')"
        @click.stop="showAddToPlaylist = !showAddToPlaylist">
        <AppIcon v-if="isInAnyPlaylist" name="ph:check-circle-fill" class="text-success" />
        <AppIcon v-else name="ph:plus-circle" />
      </button>
    </div>

    <SearchTrackMenu
      v-if="isMenuOpen && canPlay"
      :track="playerTrack"
      :anchor="menuBtnRef"
      @close="isMenuOpen = false" />

    <AddToPlaylistPopup
      v-if="showAddToPlaylist && canPlay"
      :track="{
        videoId: track.id,
        title: track.title,
        artist: track.artist,
        thumbnailUrl: track.thumbnailUrl,
        durationMs: (track.durationSeconds || 0) * 1000
      }"
      :anchor="addBtnRef"
      @close="showAddToPlaylist = false" />
  </div>
</template>

<style lang="scss" scoped>
.search-list-item {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  min-width: 0;
  width: 100%;
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: background-color var(--transition-fast);

  &:hover {
    background-color: var(--color-surface-hover);

    .search-list-item__overlay {
      opacity: 1;
    }
  }

  &--artist &__thumb {
    border-radius: 50%;
  }

  &__thumb {
    position: relative;
    width: 48px;
    height: 48px;
    border-radius: var(--radius-sm);
    background-color: var(--color-surface-raised);
    color: var(--color-text-secondary);
    font-size: 1.4rem;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;

    img {
      width: 100%;
      height: 100%;
      border-radius: inherit;
      object-fit: cover;
    }
  }

  &__overlay {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: rgba(0, 0, 0, 0.4);
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    transition: opacity var(--transition-fast);
    color: white;
    font-size: var(--text-xl);

    &--active {
      opacity: 0.6;
    }
  }

  &__info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  &__title {
    margin: 0;
    font-size: var(--text-base);
    font-weight: var(--font-weight-medium);
    color: var(--color-text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__subtitle {
    margin: 0;
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__actions {
    display: none;
    align-items: center;
    gap: var(--space-2);
    flex-shrink: 0;
  }

  &:hover &__actions,
  &:focus-within &__actions,
  &--menu-open &__actions {
    display: flex;
  }

  &__action {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border: none;
    background: transparent;
    color: var(--color-text-secondary);
    border-radius: var(--radius-full);
    cursor: pointer;
    font-size: var(--text-lg);
    transition:
      color var(--transition-fast),
      background-color var(--transition-fast);

    &:hover {
      color: var(--color-text-primary);
      background-color: var(--color-surface-raised);
    }
  }
}

@media (hover: none), (max-width: 1024px) {
  .search-list-item__actions {
    display: flex;
  }
}

.text-success {
  color: hsl(140, 60%, 50%) !important;
}

.text-primary {
  color: var(--color-primary) !important;
}
</style>
