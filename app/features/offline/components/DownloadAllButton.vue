<script setup lang="ts">
import type { Track } from '@/features/player/types/player.types';

interface Props {
  tracks: Track[];
  label: string;
}

const props = defineProps<Props>();

const RING_LENGTH = 125.66;

const { t } = useI18n({ useScope: 'global' });
const toast = useToast();
const offlineStore = useOfflineStore();
const { isOffline } = useNetworkStatus();

const isDownloading = ref(false);
const current = ref(0);
const total = ref(0);
let isLeaving = false;

const isAvailable = computed(() => offlineStore.isSupported && !isOffline.value);
const isDone = computed(
  () =>
    props.tracks.length > 0 &&
    props.tracks.every((track) => offlineStore.isTrackDownloaded(track.videoId))
);
const currentLabel = computed(() => (isDone.value ? t('offline.allDownloaded') : props.label));
const ringDash = computed(() => {
  const progress = total.value > 0 ? current.value / total.value : 0;
  return `${progress * RING_LENGTH} ${RING_LENGTH}`;
});

async function downloadAll(): Promise<void> {
  if (isDownloading.value || isDone.value) return;
  const pending = props.tracks.filter((track) => !offlineStore.isTrackDownloaded(track.videoId));
  isDownloading.value = true;
  current.value = 0;
  total.value = pending.length;
  let failedCount = 0;
  for (const track of pending) {
    if (isLeaving) break;
    await offlineStore.downloadTrack(track);
    if (offlineStore.getStatus(track.videoId) === 'error') failedCount += 1;
    current.value += 1;
  }
  isDownloading.value = false;
  if (failedCount > 0 && !isLeaving) {
    toast.danger(t('offline.downloadAllFailed', { count: failedCount }));
  }
}

onMounted(() => {
  offlineStore.ensureReady();
});

onBeforeUnmount(() => {
  isLeaving = true;
});
</script>

<template>
  <div v-if="isAvailable" class="download-all">
    <button
      type="button"
      class="download-all__action-btn"
      :class="{ 'download-all__action-btn--done': isDone }"
      :aria-label="currentLabel"
      :data-tooltip="currentLabel"
      :aria-busy="isDownloading"
      :disabled="tracks.length === 0 || isDownloading"
      @click="downloadAll">
      <svg v-if="isDownloading" viewBox="0 0 48 48" class="download-all__ring" aria-hidden="true">
        <circle class="download-all__ring-base" cx="24" cy="24" r="20" />
        <circle
          class="download-all__ring-fill"
          cx="24"
          cy="24"
          r="20"
          :stroke-dasharray="ringDash" />
      </svg>
      <AppIcon
        :name="
          isDownloading
            ? 'ph:arrow-down'
            : isDone
              ? 'ph:arrow-circle-down-fill'
              : 'ph:download-simple'
        " />
    </button>
    <span v-if="isDownloading" class="download-all__count">
      {{ t('offline.downloadProgress', { current, total }) }}
    </span>
  </div>
</template>

<style scoped lang="scss">
.download-all {
  position: relative;

  &__action-btn {
    position: relative;
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-play);
    background: transparent;
    color: var(--color-text-secondary);
    font-size: 1.5rem;
    cursor: pointer;
    transition: color var(--transition-fast);

    &:hover:not(:disabled) {
      color: var(--color-text-primary);
    }

    &:disabled {
      cursor: default;
    }

    &--done {
      color: var(--color-primary);
    }
  }

  &__ring {
    position: absolute;
    inset: 2px;
  }

  &__ring-base,
  &__ring-fill {
    fill: none;
    stroke-width: 3;
  }

  &__ring-base {
    stroke: color-mix(in srgb, var(--color-text-secondary) 30%, transparent);
  }

  &__ring-fill {
    stroke: var(--color-primary);
    stroke-linecap: round;
    transform: rotate(-90deg);
    transform-origin: center;
    transition: stroke-dasharray 0.3s ease;
  }

  &__count {
    position: absolute;
    top: 100%;
    left: 50%;
    color: var(--color-text-secondary);
    font-size: 11px;
    line-height: 1;
    white-space: nowrap;
    transform: translateX(-50%);
  }
}
</style>
