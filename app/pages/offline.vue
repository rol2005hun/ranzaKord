<script setup lang="ts">
import type { Track } from '@/features/player/types/player.types';
import type { TrackListItem } from '@/components/shared/TrackList.vue';

definePageMeta({
  layout: 'music'
});

const { t } = useI18n();
const offlineStore = useOfflineStore();
const player = usePlayer();
const showDeleteConfirm = ref(false);
const isMounted = ref(false);
const isLoading = ref(true);

onMounted(async () => {
  await offlineStore.init();
  isLoading.value = false;
  isMounted.value = true;
});

useHead({
  title: computed(() => t('offline.title'))
});

const totalSizeMb = computed(() => (offlineStore.totalSizeBytes / (1024 * 1024)).toFixed(1));

async function playTrackFromList(trackItem: TrackListItem): Promise<void> {
  if (
    player.currentTrack.value?.videoId === trackItem.id &&
    !player.isLoading.value &&
    !player.error.value
  ) {
    player.togglePlay();
    return;
  }

  const objectUrl = await offlineStore.getObjectUrl(trackItem.id);
  if (!objectUrl) return;

  const queue: Track[] = offlineStore.downloadedTracks.map((item) => ({
    videoId: item.videoId,
    title: item.title,
    artist: item.artist,
    thumbnailUrl: item.thumbnailUrl || '',
    durationSeconds: item.durationSeconds
  }));
  const startIndex = queue.findIndex((item) => item.videoId === trackItem.id);
  if (startIndex >= 0) {
    player.playQueue(queue, startIndex, true);
    return;
  }

  player.playTrack({
    videoId: trackItem.id,
    title: trackItem.title,
    artist: trackItem.artist,
    thumbnailUrl: trackItem.thumbnailUrl || '',
    durationSeconds: trackItem.durationSeconds
  });
}

function removeTrackFromList(trackItem: TrackListItem): void {
  offlineStore.removeTrack(trackItem.id);
}

const mappedTracks = computed(() => {
  return offlineStore.downloadedTracks.map((track) => ({
    id: track.videoId,
    title: track.title,
    artist: track.artist,
    thumbnailUrl: track.thumbnailUrl,
    durationSeconds: track.durationSeconds,
    addedAt: track.downloadedAt
  }));
});

const isDeleting = ref(false);

async function confirmDeleteAll(): Promise<void> {
  if (isDeleting.value) return;
  isDeleting.value = true;
  try {
    await offlineStore.removeAll();
    showDeleteConfirm.value = false;
  } finally {
    isDeleting.value = false;
  }
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
</script>

<template>
  <div class="offline-page">
    <AppMusicPage :title="t('offline.title')" :show-play-button="false">
      <template #fallback-icon>
        <AppIcon name="ph:wifi-slash-duotone" />
      </template>

      <template #meta>
        <span class="offline-header__size">
          <AppIcon name="ph:database-duotone" />
          {{ totalSizeMb }} MB
        </span>
      </template>

      <template #actions>
        <button
          v-if="offlineStore.downloadedTracks.length > 0"
          class="offline-header__delete-btn"
          @click="showDeleteConfirm = true">
          <AppIcon name="ph:trash-duotone" />
          {{ t('offline.deleteAll') }}
        </button>
      </template>

      <template #tracks>
        <div class="offline-content">
          <div v-if="isLoading" class="offline-storage offline-storage--skeleton">
            <div class="offline-storage__info">
              <AppSkeleton width="130px" height="18px" border-radius="var(--radius-sm)" />
              <AppSkeleton width="90px" height="14px" border-radius="var(--radius-sm)" />
            </div>
            <div class="offline-storage__bar">
              <AppSkeleton width="100%" height="8px" border-radius="var(--radius-full)" />
            </div>
          </div>

          <div v-else-if="offlineStore.storageQuotaBytes > 0" class="offline-storage">
            <div class="offline-storage__info">
              <span class="offline-storage__used">
                {{ t('offline.storageUsed', { size: formatSize(offlineStore.totalSizeBytes) }) }}
              </span>
              <span class="offline-storage__quota">
                {{ formatSize(offlineStore.storageQuotaBytes) }} MAX
              </span>
            </div>
            <div class="offline-storage__bar">
              <div
                class="offline-storage__fill"
                :style="{
                  width: `${Math.min(100, (offlineStore.totalSizeBytes / offlineStore.storageQuotaBytes) * 100)}%`
                }"></div>
            </div>
          </div>

          <div
            v-if="!isLoading && offlineStore.downloadedTracks.length === 0"
            class="offline-empty">
            <AppIcon name="ph:wifi-slash-duotone" class="offline-empty__icon" />
            <p class="offline-empty__title">{{ t('offline.empty') }}</p>
            <p class="offline-empty__hint">{{ t('offline.emptyHint') }}</p>
          </div>

          <AppTrackList
            v-else-if="!isLoading"
            class="offline-track-list"
            :tracks="mappedTracks"
            :columns="['index', 'title', 'date', 'time', 'action']"
            :show-thumbnails="true"
            @play="playTrackFromList"
            @remove="removeTrackFromList" />
        </div>
      </template>
    </AppMusicPage>

    <Teleport v-if="isMounted" to="body">
      <Transition name="modal">
        <div
          v-if="showDeleteConfirm"
          class="offline-confirm-overlay"
          @click.self="!isDeleting && (showDeleteConfirm = false)">
          <div class="offline-confirm-dialog">
            <h3 class="offline-confirm-title">{{ t('offline.deleteAll') }}</h3>
            <p class="offline-delete-confirm-text">{{ t('offline.deleteAllConfirm') }}</p>
            <div class="offline-confirm-actions">
              <AppButton variant="ghost" :disabled="isDeleting" @click="showDeleteConfirm = false">
                {{ t('core.actions.cancel') }}
              </AppButton>
              <AppButton variant="danger" :loading="isDeleting" @click="confirmDeleteAll">
                {{ t('offline.deleteAll') }}
              </AppButton>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped lang="scss">
.offline-page {
  height: 100%;
}

.offline-content {
  padding: 0 var(--space-6);
  padding-bottom: var(--space-8);
}

.offline-header__size {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}

.offline-header__delete-btn {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  cursor: pointer;
  transition: all var(--transition-fast);

  &:hover {
    border-color: hsl(0, 70%, 55%);
    color: hsl(0, 70%, 55%);
  }
}
.offline-storage {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-4);
  margin-bottom: var(--space-6);

  &__info {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: var(--space-2);
    font-size: var(--text-sm);
  }

  &__used {
    color: var(--color-text-primary);
    font-weight: 500;
  }

  &__quota {
    color: var(--color-text-secondary);
    font-size: var(--text-xs);
  }

  &__bar {
    width: 100%;
    height: 8px;
    background: var(--color-surface-hover);
    border-radius: var(--radius-full);
    overflow: hidden;
  }

  &__fill {
    height: 100%;
    background: linear-gradient(90deg, var(--color-primary), hsl(var(--color-primary-h), 80%, 65%));
    border-radius: var(--radius-full);
    transition: width 0.3s ease;
  }
}

.offline-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--space-16) var(--space-4);
  text-align: center;
  gap: var(--space-3);

  &__icon {
    font-size: 4rem;
    color: var(--color-text-secondary);
    opacity: 0.4;
  }

  &__title {
    font-size: var(--text-lg);
    font-weight: 600;
    color: var(--color-text-primary);
    margin: 0;
  }

  &__hint {
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
    margin: 0;
    max-width: 320px;
  }
}

.offline-track-list {
  margin-top: var(--space-4);
}

.offline-delete-confirm-text {
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  line-height: var(--leading-normal);
  margin: 0;
  margin-bottom: var(--space-6);
}

.offline-confirm-overlay {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-4);
  background-color: var(--color-overlay);
  z-index: var(--z-modal);
}

.offline-confirm-dialog {
  background: var(--color-surface-raised);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
  max-width: 400px;
  width: 100%;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
}

.offline-confirm-title {
  font-size: var(--text-lg);
  font-weight: var(--font-weight-bold);
  color: var(--color-text-primary);
  margin: 0 0 var(--space-3);
}

.offline-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-3);
}
</style>
