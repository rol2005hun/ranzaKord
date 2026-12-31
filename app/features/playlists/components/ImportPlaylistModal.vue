<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type {
  ImportDuplicateDetail,
  ImportList,
  ImportListId,
  ImportListItem,
  ImportResult,
  SkippedTrackEntry
} from '../types/playlists.types';

interface Props {
  open: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'imported', id: string): void;
}>();

const RESULT_COUNT_KEYS = {
  success: 'success',
  already: 'alreadyExists',
  skipped: 'skipped',
  failed: 'failed'
} as const satisfies Record<ImportListId, keyof ImportResult>;

const store = usePlaylistsStore();
const { t } = useI18n({ useScope: 'global' });

const url = ref('');
const openList = ref<ImportListId | null>(null);
const skippedDetailTrack = ref<ImportDuplicateDetail | null>(null);
const lastImportedId = ref<string | null>(null);

const isImporting = computed(() => store.importProgress !== null);

const hasTrackProgress = computed(() => (store.importProgress?.total ?? 0) > 0);

const progressPercent = computed(() => {
  const { current, total } = store.importProgress ?? { current: 0, total: 0 };
  return total > 0 ? Math.round((current / total) * 100) : 0;
});

const progressLabel = computed(() =>
  hasTrackProgress.value ? t('playlists.importingTracks') : t('playlists.importFetching')
);

const modalView = computed<'idle' | 'importing' | 'result' | 'skipped-detail'>(() => {
  if (skippedDetailTrack.value) return 'skipped-detail';
  if (store.importResult) return 'result';
  if (isImporting.value) return 'importing';
  return 'idle';
});

const modalTitle = computed(() => {
  if (modalView.value === 'result') return t('playlists.importComplete');
  if (modalView.value === 'importing') return t('playlists.importing');
  if (modalView.value === 'skipped-detail') {
    return skippedDetailTrack.value?.kind === 'alreadyExists'
      ? t('playlists.importAlreadyExistsDetail')
      : t('playlists.importSkippedDetail');
  }
  return t('playlists.importPlaylist');
});

watch(
  () => store.importingUrl,
  (val) => {
    if (val) url.value = val;
  },
  { immediate: true }
);

const isValidUrl = computed(() => {
  try {
    new URL(url.value);
    return url.value.includes('spotify.com/playlist') || url.value.includes('youtube.com/playlist');
  } catch {
    return false;
  }
});

const platform = computed<'spotify' | 'youtube' | null>(() => {
  if (url.value.includes('spotify.com/playlist')) return 'spotify';
  if (url.value.includes('youtube.com/playlist')) return 'youtube';
  return null;
});

const isInvalid = computed(() => url.value.length > 0 && !isValidUrl.value);

const platformIcon = computed(() => {
  if (platform.value === 'spotify') return 'ph:spotify-logo-fill';
  if (platform.value === 'youtube') return 'ph:youtube-logo-fill';
  return 'ph:link-simple';
});

async function handleImport(): Promise<void> {
  if (!isValidUrl.value || !platform.value) return;
  lastImportedId.value = null;
  const created = await store.importPlaylist(url.value, platform.value);
  if (created) {
    url.value = '';
    lastImportedId.value = created.id;
  }
}

function handleClose(): void {
  if (lastImportedId.value) {
    emit('imported', lastImportedId.value);
  }
  if (modalView.value !== 'importing') {
    lastImportedId.value = null;
    store.clearImportResult();
    openList.value = null;
    skippedDetailTrack.value = null;
    url.value = '';
  }
  emit('close');
}

function handleCancel(): void {
  store.cancelImport();
  emit('close');
}

function handleNewImport(): void {
  lastImportedId.value = null;
  store.clearImportResult();
  openList.value = null;
  skippedDetailTrack.value = null;
  url.value = '';
}

function toDuplicateItem(entry: SkippedTrackEntry): ImportListItem {
  return {
    title: entry.incoming.title,
    artist: entry.incoming.artist,
    thumbnailUrl: entry.incoming.thumbnailUrl || entry.existing.thumbnailUrl,
    duplicate: entry
  };
}

const resultLists = computed<ImportList[]>(() => {
  const result = store.importResult;
  if (!result) return [];

  const lists: ImportList[] = [
    {
      id: 'success',
      icon: 'ph:check-circle-fill',
      label: t('playlists.importSuccessCount', { count: result.success }),
      items: result.successTracks
    },
    {
      id: 'already',
      icon: 'ph:copy-fill',
      label: t('playlists.importAlreadyExistsCount', { count: result.alreadyExists }),
      items: result.alreadyExistsTracks.map(toDuplicateItem)
    },
    {
      id: 'skipped',
      icon: 'ph:skip-forward-fill',
      label: t('playlists.importSkippedCount', { count: result.skipped }),
      items: result.skippedTracks.map(toDuplicateItem)
    },
    {
      id: 'failed',
      icon: 'ph:x-circle-fill',
      label: t('playlists.importFailedCount', { count: result.failed }),
      items: result.failedTracks
    }
  ];

  return lists.filter((list) => result[RESULT_COUNT_KEYS[list.id]] > 0);
});

const comparedTracks = computed(() => {
  const entry = skippedDetailTrack.value?.entry;
  if (!entry) return [];
  return [
    { ...entry.existing, label: t('playlists.importExisting') },
    { ...entry.incoming, label: t('playlists.importIncoming') }
  ];
});

function toggleList(list: ImportListId): void {
  openList.value = openList.value === list ? null : list;
}

function openDuplicate(item: ImportListItem, list: ImportListId): void {
  if (!item.duplicate) return;
  skippedDetailTrack.value = {
    entry: item.duplicate,
    kind: list === 'already' ? 'alreadyExists' : 'skipped'
  };
}

function closeSkippedDetail(): void {
  skippedDetailTrack.value = null;
}
</script>

<template>
  <AppModal :model-value="open" :title="modalTitle" @update:model-value="handleClose">
    <div class="import-modal">
      <template v-if="modalView === 'skipped-detail'">
        <div class="import-modal__compare">
          <div
            v-for="track in comparedTracks"
            :key="track.label"
            class="import-modal__compare-side">
            <span class="import-modal__label">{{ track.label }}</span>
            <div class="import-modal__compare-track">
              <span class="import-modal__thumb import-modal__thumb--large">
                <img
                  v-if="track.thumbnailUrl"
                  :src="resizeImageUrl(track.thumbnailUrl, IMAGE_SIZE.thumb)"
                  alt="" />
                <AppIcon v-else name="ph:music-notes-simple" />
              </span>
              <span class="import-modal__track-text">
                <span class="import-modal__track-title">{{ track.title }}</span>
                <span class="import-modal__track-artist">{{ track.artist }}</span>
              </span>
              <a
                v-if="track.videoId"
                :href="`https://youtube.com/watch?v=${track.videoId}`"
                target="_blank"
                rel="noopener"
                class="import-modal__compare-link"
                :aria-label="`${track.title} – YouTube`">
                <AppIcon name="ph:youtube-logo" />
              </a>
            </div>
          </div>
        </div>

        <div class="import-modal__actions">
          <button
            type="button"
            class="import-modal__button import-modal__button--secondary"
            @click="closeSkippedDetail">
            {{ $t('core.actions.back') }}
          </button>
        </div>
      </template>

      <template v-else-if="modalView === 'result' && store.importResult">
        <div v-if="store.importSource" class="import-modal__source">
          <span class="import-modal__thumb import-modal__thumb--large">
            <img v-if="store.importSource.imageUrl" :src="store.importSource.imageUrl" alt="" />
            <AppIcon v-else name="ph:music-notes-simple" />
          </span>
          <span class="import-modal__source-name">{{ store.importSource.name }}</span>
        </div>

        <p
          v-if="store.importResult.isTruncated"
          class="import-modal__notice import-modal__result-row--truncated">
          <AppIcon name="ph:warning-fill" class="import-modal__notice-icon" />
          {{ $t('playlists.importTruncated') }}
        </p>

        <div class="import-modal__results">
          <div v-for="list in resultLists" :key="list.id" class="import-modal__group">
            <button
              type="button"
              class="import-modal__result-row"
              :class="`import-modal__result-row--${list.id}`"
              :aria-expanded="openList === list.id"
              :disabled="list.items.length === 0"
              @click="toggleList(list.id)">
              <AppIcon :name="list.icon" class="import-modal__result-icon" />
              <span class="import-modal__result-label">{{ list.label }}</span>
              <AppIcon
                v-if="list.items.length > 0"
                class="import-modal__caret"
                :name="openList === list.id ? 'ph:caret-up' : 'ph:caret-down'" />
            </button>

            <ul v-if="openList === list.id" class="import-modal__tracks" tabindex="0">
              <li v-for="(item, index) in list.items" :key="`${list.id}-${index}`">
                <component
                  :is="item.duplicate ? 'button' : 'div'"
                  :type="item.duplicate ? 'button' : undefined"
                  class="import-modal__track"
                  @click="openDuplicate(item, list.id)">
                  <span class="import-modal__thumb">
                    <img
                      v-if="item.thumbnailUrl"
                      :src="resizeImageUrl(item.thumbnailUrl, IMAGE_SIZE.thumb)"
                      class="import-modal__failed-thumb"
                      loading="lazy"
                      alt="" />
                    <AppIcon v-else name="ph:music-notes-simple" />
                  </span>
                  <span class="import-modal__track-text">
                    <span class="import-modal__track-title">{{ item.title }}</span>
                    <span class="import-modal__track-artist">{{ item.artist }}</span>
                  </span>
                  <AppIcon
                    v-if="item.duplicate"
                    name="ph:caret-right"
                    class="import-modal__caret" />
                </component>
              </li>
            </ul>
          </div>
        </div>

        <div class="import-modal__actions">
          <button
            type="button"
            class="import-modal__button import-modal__button--secondary"
            @click="handleNewImport">
            {{ $t('playlists.importNewImport') }}
          </button>
          <button
            type="button"
            class="import-modal__button import-modal__button--primary"
            @click="handleClose">
            {{ $t('core.actions.close') }}
          </button>
        </div>
      </template>

      <template v-else-if="modalView === 'importing'">
        <div class="import-modal__progress-view">
          <div class="import-modal__progress-cover">
            <img v-if="store.importSource?.imageUrl" :src="store.importSource.imageUrl" alt="" />
            <AppSpinner v-else size="md" />
          </div>
          <div class="import-modal__progress-body">
            <span v-if="store.importSource" class="import-modal__progress-name">
              {{ store.importSource.name }}
            </span>
            <div class="import-modal__progress-status">
              <span role="status">{{ progressLabel }}</span>
              <span v-if="hasTrackProgress" class="import-modal__progress-count">
                {{ store.importProgress?.current }}/{{ store.importProgress?.total }}
              </span>
            </div>
            <div
              class="import-modal__progress-bar"
              :class="{ 'import-modal__progress-bar--indeterminate': !hasTrackProgress }"
              role="progressbar"
              :aria-label="progressLabel"
              :aria-valuenow="hasTrackProgress ? progressPercent : undefined"
              aria-valuemin="0"
              aria-valuemax="100">
              <div
                class="import-modal__progress-fill"
                :style="hasTrackProgress ? { width: `${progressPercent}%` } : undefined" />
            </div>
            <span v-if="!hasTrackProgress" class="import-modal__progress-hint">
              {{ $t('playlists.importFetchingHint') }}
            </span>
          </div>
        </div>

        <div class="import-modal__actions">
          <button
            type="button"
            class="import-modal__button import-modal__button--secondary"
            @click="handleCancel">
            {{ $t('core.actions.stop') }}
          </button>
        </div>
      </template>

      <template v-else>
        <p class="import-modal__intro">{{ $t('playlists.importIntro') }}</p>

        <div class="import-modal__field">
          <label class="import-modal__label" for="import-url">
            {{ $t('playlists.importUrlLabel') }}
          </label>
          <div class="import-modal__input-wrap">
            <AppIcon :name="platformIcon" class="import-modal__input-icon" />
            <input
              id="import-url"
              v-model.trim="url"
              type="url"
              inputmode="url"
              autocomplete="off"
              class="import-modal__input"
              :placeholder="$t('playlists.importUrlPlaceholder')"
              :aria-invalid="isInvalid"
              :aria-describedby="isInvalid ? 'import-url-hint' : undefined"
              @keyup.enter="handleImport" />
          </div>
          <p v-if="isInvalid" id="import-url-hint" class="import-modal__hint">
            {{ $t('playlists.importInvalidUrl') }}
          </p>
        </div>

        <div class="import-modal__actions">
          <button
            type="button"
            class="import-modal__button import-modal__button--secondary"
            @click="handleClose">
            {{ $t('core.actions.cancel') }}
          </button>
          <button
            type="button"
            class="import-modal__button import-modal__button--primary"
            :disabled="!isValidUrl"
            @click="handleImport">
            {{ $t('playlists.importAction') }}
          </button>
        </div>
      </template>
    </div>
  </AppModal>
</template>

<style scoped lang="scss">
.import-modal {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);

  &__intro {
    margin: 0;
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
    line-height: 1.5;
  }

  &__field {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  &__label {
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
  }

  &__input-wrap {
    position: relative;
  }

  &__input-icon {
    position: absolute;
    top: 50%;
    left: var(--space-3);
    font-size: 1.375rem;
    transform: translateY(-50%);
    pointer-events: none;
  }

  &__input {
    box-sizing: border-box;
    width: 100%;
    height: 48px;
    padding: 0 var(--space-3) 0 calc(var(--space-3) + 1.375rem + var(--space-3));
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-bg);
    color: var(--color-text-primary);
    font: inherit;
    font-size: 1rem;
    text-overflow: ellipsis;
    transition: border-color var(--transition-fast);

    &::placeholder {
      color: var(--color-text-secondary);
    }

    &:focus {
      border-color: var(--color-text-primary);
      outline: none;
    }

    &[aria-invalid='true'] {
      border-color: var(--color-danger);
    }
  }

  &__hint {
    margin: 0;
    color: var(--color-text-primary);
    font-size: var(--text-sm);
  }

  &__progress-view {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-2) 0;
  }

  &__progress-cover {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 88px;
    height: 88px;
    overflow: hidden;
    border-radius: var(--radius-md);
    background: var(--color-surface-hover);

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__progress-body {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
  }

  &__progress-name {
    overflow: hidden;
    font-size: var(--text-base);
    font-weight: 600;
    color: var(--color-text-primary);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__progress-status {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
  }

  &__progress-count {
    font-variant-numeric: tabular-nums;
    color: var(--color-text-primary);
  }

  &__progress-bar {
    height: 6px;
    overflow: hidden;
    border-radius: 999px;
    background: var(--color-surface-hover);

    &--indeterminate .import-modal__progress-fill {
      width: 35%;
      animation: import-progress-slide 1.4s ease-in-out infinite;
    }
  }

  &__progress-fill {
    height: 100%;
    border-radius: inherit;
    background: var(--color-primary);
    transition: width 0.3s ease;
  }

  &__progress-hint {
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
  }

  &__source,
  &__compare-track {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  &__source-name {
    overflow: hidden;
    font-size: var(--text-base);
    font-weight: var(--font-weight-semibold);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__thumb {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 40px;
    height: 40px;
    overflow: hidden;
    border-radius: var(--radius-sm);
    background: var(--color-surface-hover);
    color: var(--color-text-secondary);
    font-size: 1.125rem;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    &--large {
      width: 56px;
      height: 56px;
      border-radius: var(--radius-md);
      font-size: 1.5rem;
    }
  }

  &__notice {
    display: flex;
    gap: var(--space-3);
    margin: 0;
    padding: var(--space-3) var(--space-4);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    font-size: var(--text-sm);
    line-height: 1.5;
  }

  &__notice-icon {
    flex-shrink: 0;
    color: var(--color-warning);
    font-size: 1.25rem;
  }

  &__results {
    overflow: hidden;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
  }

  &__group + &__group {
    border-top: 1px solid var(--color-border);
  }

  &__result-row,
  &__track {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    box-sizing: border-box;
    width: 100%;
    border: 0;
    background: none;
    color: var(--color-text-primary);
    font: inherit;
    font-size: var(--text-sm);
    text-align: left;
  }

  &__result-row {
    min-height: 52px;
    padding: var(--space-2) var(--space-4);
    font-weight: var(--font-weight-medium);
  }

  &__result-row:not(:disabled),
  button.import-modal__track {
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover);
    }
  }

  &__result-icon {
    flex-shrink: 0;
    color: var(--color-text-secondary);
    font-size: 1.375rem;
  }

  &__result-row--success &__result-icon {
    color: var(--color-success);
  }

  &__result-row--failed &__result-icon {
    color: var(--color-danger);
  }

  &__result-label {
    flex: 1;
    min-width: 0;
  }

  &__caret {
    flex-shrink: 0;
    color: var(--color-text-secondary);
  }

  &__tracks {
    max-height: 240px;
    margin: 0;
    padding: 0 0 var(--space-2);
    overflow-y: auto;
    list-style: none;
    scrollbar-width: thin;
    scrollbar-color: var(--color-border) transparent;
  }

  &__track {
    padding: var(--space-2) var(--space-4);
  }

  &__track-text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__track-title,
  &__track-artist {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__track-title {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
  }

  &__track-artist {
    color: var(--color-text-secondary);
    font-size: var(--text-xs);
  }

  &__compare {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }

  &__compare-side {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  &__compare-track {
    padding: var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
  }

  &__compare-link {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: var(--radius-md);
    color: var(--color-text-primary);
    font-size: 1.375rem;

    &:hover {
      background: var(--color-surface-hover);
    }
  }

  &__actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-3);
  }

  &__button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 44px;
    padding: 0 var(--space-6);
    border: 0;
    border-radius: var(--radius-control);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    cursor: pointer;

    &--secondary {
      background: none;
      color: var(--color-text-primary);

      &:hover {
        background: var(--color-surface-hover);
      }
    }

    &--primary {
      background: var(--color-primary);
      color: var(--color-primary-foreground);

      &:hover:not(:disabled) {
        background: var(--color-primary-hover);
      }

      &:disabled {
        background: var(--color-surface-hover);
        color: var(--color-text-secondary);
        cursor: default;
      }
    }
  }

  @media (max-width: 576px) {
    &__button {
      flex: 1;
      padding: 0 var(--space-3);
    }
  }
}

@keyframes import-progress-slide {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(290%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .import-modal__progress-bar--indeterminate .import-modal__progress-fill {
    width: 100%;
    opacity: 0.5;
    animation: none;
  }
}
</style>
