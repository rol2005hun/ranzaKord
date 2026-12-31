<script setup lang="ts">
import type { TrackListItem } from '@/components/shared/TrackList.vue';
import type { OfflineTrack } from '@/features/offline/types/offline.types';
import type { Track } from '@/features/player/types/player.types';

const MAX_EMPTY_COVERS = 3;

const { locale } = useI18n({ useScope: 'global' });
const offlineStore = useOfflineStore();
const playerStore = usePlayerStore();
const playlistsStore = usePlaylistsStore();
const player = usePlayer();
const { isOffline } = useNetworkStatus();

const isLoading = ref(true);
const isConfirmOpen = ref(false);
const isDeleting = ref(false);

const trackCount = computed(() => offlineStore.downloadedTracks.length);
const usedPercent = computed(() =>
  Math.min(100, (offlineStore.totalSizeBytes / offlineStore.storageQuotaBytes) * 100)
);

const listItems = computed<TrackListItem[]>(() =>
  offlineStore.downloadedTracks.map((track) => ({
    id: track.videoId,
    title: track.title,
    artist: track.artist,
    thumbnailUrl: track.thumbnailUrl,
    durationSeconds: track.durationSeconds,
    addedAt: track.downloadedAt
  }))
);

const emptyCovers = computed(() =>
  playlistsStore.playlists
    .map((playlist) => playlist.imageUrl)
    .filter((url): url is string => Boolean(url))
    .slice(0, MAX_EMPTY_COVERS)
);

onMounted(async () => {
  await offlineStore.init();
  isLoading.value = false;
});

function toTrack(track: OfflineTrack): Track {
  return {
    videoId: track.videoId,
    title: track.title,
    artist: track.artist,
    thumbnailUrl: track.thumbnailUrl || '',
    durationSeconds: track.durationSeconds
  };
}

function playTracks(tracks: Track[], startIndex = 0): void {
  playerStore.playbackContext = null;
  player.playQueue(tracks, startIndex, true);
}

function playAll(): void {
  playTracks(offlineStore.downloadedTracks.map(toTrack));
}

function playShuffled(): void {
  playTracks(shuffleList(offlineStore.downloadedTracks.map(toTrack)));
}

function playFromList(item: TrackListItem): void {
  const isCurrent = player.currentTrack.value?.videoId === item.id;
  if (isCurrent && !player.isLoading.value && !player.error.value) {
    player.togglePlay();
    return;
  }
  const startIndex = offlineStore.downloadedTracks.findIndex(({ videoId }) => videoId === item.id);
  if (startIndex >= 0) playTracks(offlineStore.downloadedTracks.map(toTrack), startIndex);
}

async function removeAll(): Promise<void> {
  isDeleting.value = true;
  try {
    await offlineStore.removeAll();
    isConfirmOpen.value = false;
  } finally {
    isDeleting.value = false;
  }
}
</script>

<template>
  <div class="offline">
    <header class="offline__header">
      <div>
        <h1 class="offline__title">{{ $t('offline.title') }}</h1>
        <p v-if="trackCount > 0" class="offline__subtitle">
          {{ $t('offline.summary', { count: trackCount }) }}
        </p>
      </div>
      <div v-if="trackCount > 0" class="offline__actions">
        <AppButton @click="playAll">
          <AppIcon name="ph:play-fill" />
          {{ $t('player.play') }}
        </AppButton>
        <button
          type="button"
          class="offline__action offline__action--shuffle"
          :aria-label="$t('player.shuffle')"
          :data-tooltip="$t('player.shuffle')"
          @click="playShuffled">
          <AppIcon name="ph:shuffle" />
        </button>
        <button
          type="button"
          class="offline__action offline__action--delete"
          :aria-label="$t('offline.deleteAll')"
          :data-tooltip="$t('offline.deleteAll')"
          @click="isConfirmOpen = true">
          <AppIcon name="ph:trash" />
        </button>
      </div>
    </header>

    <div v-if="isLoading" aria-hidden="true">
      <AppSkeleton width="100%" height="12px" border-radius="var(--radius-control)" />
      <div class="offline__skeleton">
        <AppSkeleton
          v-for="row in 6"
          :key="row"
          width="100%"
          height="44px"
          border-radius="var(--radius-md)" />
      </div>
    </div>

    <template v-else-if="trackCount > 0">
      <div v-if="offlineStore.storageQuotaBytes > 0" class="offline__storage">
        <div class="offline__bar">
          <div class="offline__bar-fill" :style="{ width: `${usedPercent}%` }" />
        </div>
        <div class="offline__storage-text">
          <span>
            {{
              $t('offline.storageUsed', {
                size: formatFileSize(offlineStore.totalSizeBytes, locale)
              })
            }}
          </span>
          <span>
            {{
              $t('offline.storageLimit', {
                size: formatFileSize(offlineStore.storageQuotaBytes, locale)
              })
            }}
          </span>
        </div>
      </div>

      <AppTrackList
        :tracks="listItems"
        :columns="['index', 'title', 'date', 'time', 'action']"
        show-thumbnails
        @play="playFromList"
        @remove="offlineStore.removeTrack($event.id)" />
    </template>

    <div v-else class="offline__empty">
      <div class="offline__covers" aria-hidden="true">
        <AppCoverImage
          v-for="cover in emptyCovers"
          :key="cover"
          :src="cover"
          class="offline__cover">
          <AppIcon name="ph:music-notes" />
        </AppCoverImage>
        <span v-if="emptyCovers.length === 0" class="offline__cover offline__cover--icon">
          <AppIcon name="ph:music-notes" />
        </span>
      </div>
      <h2 class="offline__empty-title">{{ $t('offline.empty') }}</h2>
      <p class="offline__empty-text">{{ $t('offline.emptyHint') }}</p>
      <NuxtLink v-if="!isOffline" to="/library" class="offline__empty-link">
        {{ $t('offline.openLibrary') }}
      </NuxtLink>
    </div>

    <AppConfirmModal
      v-model="isConfirmOpen"
      :title="$t('offline.deleteAllTitle')"
      :text="$t('offline.deleteAllConfirm', { count: trackCount })"
      :confirm-label="$t('offline.deleteAll')"
      :loading="isDeleting"
      @confirm="removeAll" />
  </div>
</template>

<style scoped lang="scss">
.offline {
  --btn-radius: var(--radius-control);
  --track-list-gutter: 0;
  --btn-border-width: 0;
  --btn-padding-y-md: 0.75rem;
  --btn-padding-x-md: 1.5rem;

  padding: var(--page-padding);

  &__header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-4);
    margin-bottom: var(--space-8);
  }

  &__title {
    font-size: var(--text-display);
    line-height: 1.05;
  }

  &__subtitle {
    margin: var(--space-3) 0 0;
    color: var(--color-text-secondary);
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  &__action {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: var(--radius-control);
    background: none;
    color: var(--color-text-primary);
    font-size: 1.25rem;
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover);
    }

    &:focus-visible {
      outline: 2px solid var(--color-text-primary);
      outline-offset: 2px;
    }
  }

  &__skeleton {
    display: grid;
    gap: var(--space-3);
    margin-top: var(--space-10);
  }

  &__storage {
    margin-bottom: var(--space-6);
  }

  &__bar {
    height: 12px;
    overflow: hidden;
    border-radius: var(--radius-control);
    background: var(--color-surface-hover);
  }

  &__bar-fill {
    min-width: 6px;
    height: 100%;
    background: var(--color-primary);
    transition: width var(--transition-slow);
  }

  &__storage-text {
    display: flex;
    justify-content: space-between;
    gap: var(--space-4);
    margin-top: var(--space-3);
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: var(--space-10) 0;
    text-align: center;
  }

  &__covers {
    display: flex;
    margin-bottom: var(--space-8);
  }

  &__cover {
    display: block;
    width: 132px;
    height: 132px;
    margin: 0 -22px;
    overflow: hidden;
    border-radius: var(--radius-lg);

    &:nth-child(1) {
      transform: rotate(-9deg);
    }

    &:nth-child(2) {
      transform: rotate(3deg);
    }

    &:nth-child(3) {
      transform: rotate(10deg);
    }

    &--icon {
      display: grid;
      place-items: center;
      background: var(--color-surface-hover);
      color: var(--color-text-secondary);
      font-size: 3rem;
    }
  }

  &__empty-title {
    font-size: var(--text-2xl);
  }

  &__empty-text {
    max-width: 40ch;
    margin: var(--space-3) 0 var(--space-6);
    color: var(--color-text-secondary);
    line-height: var(--leading-normal);
  }

  &__empty-link {
    display: inline-flex;
    align-items: center;
    min-height: 46px;
    padding: 0 var(--space-6);
    border-radius: var(--radius-control);
    background: var(--color-primary);
    color: var(--color-primary-foreground);
    font-weight: var(--font-weight-semibold);
    text-decoration: none;

    &:hover {
      background: var(--color-primary-hover);
    }
  }

  @container page (max-width: 600px) {
    &__header {
      margin-bottom: var(--space-6);
    }

    &__storage {
      margin-bottom: var(--space-4);
    }
  }
}
</style>
