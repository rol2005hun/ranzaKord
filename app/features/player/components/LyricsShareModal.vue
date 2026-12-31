<script setup lang="ts">
import { downloadBlob, toPngBlob } from '@/utils/imageCard';

import { drawLyricsCard } from '../utils/lyricsCard';

import type { Track } from '../types/player.types';

interface Props {
  modelValue: boolean;
  track: Track;
  lines: string[];
  activeIndex?: number;
}

const props = withDefaults(defineProps<Props>(), { activeIndex: 0 });

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

const MAX_LINES = 6;
const FILE_NAME = 'ranzakord-lyrics.png';

const { t } = useI18n({ useScope: 'global' });
const toast = useToast();

const selected = ref<number[]>([]);
const previewUrl = ref('');
const isSharing = ref(false);
const canShare = ref(false);
const listRef = ref<HTMLElement | null>(null);
let blob: Blob | null = null;
let drawId = 0;

const chosenLines = computed(() =>
  [...selected.value].sort((a, b) => a - b).map((index) => props.lines[index] ?? '')
);

function clearPreview(): void {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
  previewUrl.value = '';
  blob = null;
}

function toggleLine(index: number): void {
  if (selected.value.includes(index)) {
    selected.value = selected.value.filter((item) => item !== index);
  } else if (selected.value.length < MAX_LINES) {
    selected.value = [...selected.value, index];
  }
}

async function draw(): Promise<void> {
  const currentId = ++drawId;
  if (!props.modelValue || chosenLines.value.length === 0) {
    clearPreview();
    return;
  }
  const canvas = document.createElement('canvas');
  try {
    await drawLyricsCard(canvas, {
      lines: chosenLines.value,
      title: props.track.title,
      artist: props.track.artist,
      thumbnailUrl: props.track.thumbnailUrl,
      brand: t('core.appName')
    });
    const drawn = await toPngBlob(canvas);
    if (currentId !== drawId) return;
    clearPreview();
    blob = drawn;
    previewUrl.value = URL.createObjectURL(drawn);
  } catch {
    if (currentId === drawId) toast.danger(t('player.lyricsShare.failed'));
  }
}

function save(): void {
  if (blob) downloadBlob(blob, FILE_NAME);
}

async function share(): Promise<void> {
  if (!blob || isSharing.value) return;
  isSharing.value = true;
  try {
    await navigator.share({ files: [new File([blob], FILE_NAME, { type: 'image/png' })] });
  } catch (error) {
    if ((error as DOMException).name !== 'AbortError') toast.danger(t('player.lyricsShare.failed'));
  } finally {
    isSharing.value = false;
  }
}

watch(
  () => props.modelValue,
  async (isOpen) => {
    if (!isOpen) return;
    const start = Math.min(Math.max(0, props.activeIndex), props.lines.length - 1);
    selected.value = [start, start + 1].filter((index) => index < props.lines.length);
    await nextTick();
    listRef.value
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
);
watch([chosenLines, () => props.modelValue], () => void draw());
watch(
  () => props.track.videoId,
  () => emit('update:modelValue', false)
);

onMounted(() => {
  const file = new File([], FILE_NAME, { type: 'image/png' });
  canShare.value = Boolean(navigator.canShare?.({ files: [file] }));
});
onBeforeUnmount(clearPreview);
</script>

<template>
  <AppModal
    :model-value="modelValue"
    :title="$t('player.lyricsShare.title')"
    size="lg"
    is-on-top
    @update:model-value="emit('update:modelValue', $event)">
    <div class="lyrics-share">
      <div class="lyrics-share__choose">
        <p class="lyrics-share__hint">{{ $t('player.lyricsShare.hint', { count: MAX_LINES }) }}</p>
        <div ref="listRef" class="lyrics-share__lines">
          <button
            v-for="(line, index) in lines"
            :key="index"
            type="button"
            class="lyrics-share__line"
            :class="{ 'lyrics-share__line--active': selected.includes(index) }"
            :aria-pressed="selected.includes(index)"
            :disabled="!selected.includes(index) && selected.length >= MAX_LINES"
            @click="toggleLine(index)">
            {{ line }}
          </button>
        </div>
      </div>
      <div class="lyrics-share__preview">
        <img v-if="previewUrl" :src="previewUrl" :alt="chosenLines.join(' / ')" />
        <AppSkeleton v-else-if="selected.length > 0" border-radius="var(--radius-lg)" />
        <p v-else class="lyrics-share__hint">{{ $t('player.lyricsShare.empty') }}</p>
      </div>
    </div>
    <template #footer>
      <AppButton
        :variant="canShare ? 'secondary' : 'primary'"
        :disabled="!previewUrl"
        @click="save">
        <AppIcon name="ph:download-simple" />
        {{ $t('player.lyricsShare.save') }}
      </AppButton>
      <AppButton v-if="canShare" :disabled="!previewUrl" :loading="isSharing" @click="share">
        <AppIcon name="ph:share-network" />
        {{ $t('player.lyricsShare.share') }}
      </AppButton>
    </template>
  </AppModal>
</template>

<style scoped lang="scss">
.lyrics-share {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 230px;
  gap: var(--space-6);

  &__choose {
    min-width: 0;
  }

  &__hint {
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }

  &__lines {
    display: flex;
    flex-direction: column;
    gap: 2px;
    height: min(370px, 48dvh);
    margin-top: var(--space-3);
    overflow-y: auto;
  }

  &__line {
    flex-shrink: 0;
    padding: var(--space-2) var(--space-3);
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    color: var(--color-text-secondary);
    font: inherit;
    text-align: left;
    cursor: pointer;

    &:hover:not(:disabled) {
      background: var(--color-surface-hover);
    }

    &:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    &--active {
      background: var(--color-surface-hover);
      color: var(--color-text-primary);
      font-weight: var(--font-weight-semibold);
    }
  }

  &__preview {
    display: grid;
    place-items: center;
    aspect-ratio: 9 / 16;
    text-align: center;

    img {
      width: 100%;
      border-radius: var(--radius-lg);
    }
  }

  @media (max-width: 640px) {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);

    &__lines {
      height: 24dvh;
    }

    &__preview {
      height: 38dvh;
      margin: 0 auto;

      img {
        width: auto;
        height: 100%;
      }
    }
  }
}
</style>
