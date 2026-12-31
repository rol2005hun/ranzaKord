<script setup lang="ts">
import { formatFileSize } from '@/utils/fileSize';
import { openExternalUrl } from '@/utils/tauri';

import type { ReleaseNoteBlock, ReleaseNoteSegment } from '@/features/updater/types/updater.types';

const { updateInfo, hasNativeAndroidUpdater, installUpdate, dismissUpdate } = useAppUpdate();

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

const config = useRuntimeConfig();

const isExternalUpdate = computed(() => !!updateInfo.value.externalDownloadUrl);
const isAndroid = import.meta.client && /android/i.test(navigator.userAgent);
const useExternalButton = computed(
  () => isExternalUpdate.value && !(isAndroid && hasNativeAndroidUpdater.value)
);

const { t, locale } = useI18n({ useScope: 'global' });

const title = computed(() =>
  updateInfo.value.version
    ? t('updater.arrived', { version: updateInfo.value.version })
    : t('updater.updateAvailable')
);

const percent = computed(() =>
  updateInfo.value.total > 0
    ? Math.min(100, Math.round((updateInfo.value.progress / updateInfo.value.total) * 100))
    : null
);

const progressLabel = computed(() => {
  const label = t('updater.downloading');
  if (percent.value === null) return label;
  const done = formatFileSize(updateInfo.value.progress, locale.value);
  const total = formatFileSize(updateInfo.value.total, locale.value);
  return `${label}, ${done} / ${total}`;
});

const details = computed(() => {
  const parts: string[] = [];
  if (updateInfo.value.downloadSize)
    parts.push(formatFileSize(updateInfo.value.downloadSize, locale.value));
  if (updateInfo.value.date)
    parts.push(
      new Date(updateInfo.value.date).toLocaleDateString(locale.value, {
        month: 'short',
        day: 'numeric'
      })
    );
  if (config.public.appVersion)
    parts.push(t('updater.current', { version: config.public.appVersion }));
  return parts.join(', ');
});

function close(): void {
  if (!updateInfo.value.isMandatory) {
    emit('update:modelValue', false);
    dismissUpdate();
  }
}

function parseInlineSegments(text: string): ReleaseNoteSegment[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  const segments: ReleaseNoteSegment[] = [];

  for (const token of tokens) {
    if (!token) continue;
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      segments.push({ kind: 'bold', value: token.slice(2, -2) });
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      segments.push({ kind: 'code', value: token.slice(1, -1) });
    } else {
      segments.push({ kind: 'text', value: token });
    }
  }

  return segments;
}

const parsedReleaseNotes = computed<ReleaseNoteBlock[]>(() => {
  const raw = updateInfo.value.body?.trim();
  if (!raw) return [];

  const blocks: ReleaseNoteBlock[] = [];
  const lines = raw.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch?.[1]) {
      blocks.push({ kind: 'heading', segments: parseInlineSegments(headingMatch[1].trim()) });
      continue;
    }

    const bulletMatch = line.match(/^[-*]\s+(.+)$/);
    if (bulletMatch?.[1]) {
      blocks.push({ kind: 'bullet', segments: parseInlineSegments(bulletMatch[1].trim()) });
      continue;
    }

    blocks.push({ kind: 'paragraph', segments: parseInlineSegments(line) });
  }

  return blocks;
});

async function downloadExternal(): Promise<void> {
  const url = updateInfo.value.externalDownloadUrl;
  if (!url) return;
  try {
    await openExternalUrl(url);
  } catch {
    window.open(url, '_blank');
  }
}
</script>

<template>
  <AppModal
    :model-value="props.modelValue"
    :title="title"
    :persistent="updateInfo.isMandatory"
    @update:model-value="close">
    <div class="update-modal">
      <p v-if="updateInfo.isMandatory" class="update-modal__mandatory">
        <AppIcon name="ph:warning-circle" />
        {{ $t('updater.mandatory') }}
      </p>

      <div v-if="parsedReleaseNotes.length" class="update-modal__notes">
        <template v-for="(block, index) in parsedReleaseNotes" :key="index">
          <component
            :is="block.kind === 'heading' ? 'h3' : 'p'"
            class="update-modal__note"
            :class="`update-modal__note--${block.kind}`">
            <template v-for="(segment, segmentIndex) in block.segments" :key="segmentIndex">
              <strong v-if="segment.kind === 'bold'">{{ segment.value }}</strong>
              <code v-else-if="segment.kind === 'code'">{{ segment.value }}</code>
              <template v-else>{{ segment.value }}</template>
            </template>
          </component>
        </template>
      </div>
      <p v-else-if="updateInfo.version" class="update-modal__muted">
        {{ $t('updater.noReleaseNotes') }}
      </p>

      <p v-if="updateInfo.error" class="update-modal__error" role="alert">{{ updateInfo.error }}</p>

      <div v-if="updateInfo.downloading" class="update-modal__progress">
        <div
          class="update-modal__bar"
          role="progressbar"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="percent ?? undefined"
          :aria-label="$t('updater.downloading')">
          <div class="update-modal__fill" :style="{ width: `${percent ?? 100}%` }" />
        </div>
        <div class="update-modal__numbers">
          <span>{{ progressLabel }}</span>
          <span v-if="percent !== null">{{ percent }}%</span>
        </div>
      </div>
      <p v-else-if="updateInfo.readyToInstall" class="update-modal__ready" role="status">
        <AppIcon name="ph:check-circle" />
        {{
          $t(
            isAndroid && hasNativeAndroidUpdater
              ? 'updater.androidReadyToInstall'
              : 'updater.readyToInstall'
          )
        }}
      </p>
      <p v-else-if="details" class="update-modal__muted">{{ details }}</p>
    </div>

    <template #footer>
      <AppButton v-if="!updateInfo.isMandatory" variant="ghost" @click="close">
        {{ $t('updater.skip') }}
      </AppButton>

      <AppButton v-if="useExternalButton" variant="primary" @click="downloadExternal">
        <AppIcon name="ph:download-simple" />
        {{ isAndroid ? $t('updater.downloadApk') : $t('updater.openInBrowser') }}
      </AppButton>

      <AppButton
        v-else
        variant="primary"
        :loading="updateInfo.downloading"
        :disabled="updateInfo.downloading"
        @click="installUpdate">
        <AppIcon :name="updateInfo.readyToInstall ? 'ph:arrow-clockwise' : 'ph:download-simple'" />
        {{
          updateInfo.readyToInstall
            ? isAndroid && hasNativeAndroidUpdater
              ? $t('updater.installNow')
              : $t('updater.restartNow')
            : updateInfo.downloading
              ? $t('updater.installing')
              : $t('updater.installAndRestart')
        }}
      </AppButton>
    </template>
  </AppModal>
</template>

<style scoped lang="scss">
.update-modal {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);

  &__mandatory,
  &__ready {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0;
    font-weight: var(--font-weight-medium);
  }

  &__mandatory,
  &__error {
    color: var(--color-danger);
  }

  &__error,
  &__muted {
    margin: 0;
    font-size: var(--text-sm);
  }

  &__muted,
  &__numbers {
    color: var(--color-text-secondary);
  }

  &__notes {
    line-height: 1.6;
    overflow-wrap: anywhere;
  }

  &__note {
    margin: 0 0 var(--space-2);

    &--heading {
      margin-top: var(--space-4);
      font-size: var(--text-base);
      font-weight: var(--font-weight-semibold);

      &:first-child {
        margin-top: 0;
      }
    }

    &--bullet {
      display: list-item;
      margin: 0 0 var(--space-1) 20px;
      list-style: disc;
    }

    code {
      padding: 1px 5px;
      border-radius: var(--radius-sm);
      background: var(--color-surface-hover);
      font-size: 0.875em;
    }
  }

  &__bar {
    height: 8px;
    overflow: hidden;
    border-radius: var(--radius-full);
    background: var(--color-surface-hover);
  }

  &__fill {
    height: 100%;
    border-radius: inherit;
    background: var(--color-primary);
    transition: width 0.3s ease;
  }

  &__numbers {
    display: flex;
    justify-content: space-between;
    margin-top: var(--space-2);
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
  }
}
</style>
