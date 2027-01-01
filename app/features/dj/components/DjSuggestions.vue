<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { SuggestionReason } from '../types/dj.types';
import type { Track } from '@/features/player/types/player.types';

interface Props {
  disabled?: boolean;
}

withDefaults(defineProps<Props>(), { disabled: false });

const emit = defineEmits<{
  pick: [track: Track];
}>();

const { t, n } = useI18n({ useScope: 'global' });
const crate = useDjCrate();

const missingIds = computed(() =>
  crate.suggestions.value.filter(({ item }) => !item.track).map(({ item }) => item.videoId)
);

watch(
  () => missingIds.value.join(),
  () => {
    for (const videoId of missingIds.value) void crate.loadTrack(videoId);
  },
  { immediate: true }
);

function getReason({ id, bpm }: SuggestionReason): string {
  const change = bpm === undefined ? '' : `${bpm > 0 ? '+' : ''}${n(Math.round(bpm))}`;
  return t(`dj.suggestions.reasons.${id}`, { bpm: change });
}
</script>

<template>
  <section class="dj-suggestions" :aria-label="$t('dj.suggestions.title')">
    <h3 class="dj-suggestions__title">{{ $t('dj.suggestions.title') }}</h3>
    <p v-if="crate.suggestions.value.length === 0" class="dj-suggestions__muted">
      {{ $t('dj.suggestions.empty') }}
    </p>
    <ul v-else class="dj-suggestions__list">
      <li v-for="{ item, reasons } in crate.suggestions.value" :key="item.videoId">
        <button
          v-if="item.track"
          type="button"
          class="dj-suggestions__item"
          :disabled="disabled"
          @click="emit('pick', item.track)">
          <AppCoverImage
            class="dj-suggestions__cover"
            :src="resizeImageUrl(item.track.thumbnailUrl, IMAGE_SIZE.thumb)" />
          <span class="dj-suggestions__names">
            <span class="dj-suggestions__name">{{ item.track.title }}</span>
            <span class="dj-suggestions__muted">{{ reasons.map(getReason).join(', ') }}</span>
          </span>
        </button>
        <div v-else class="dj-suggestions__item app-skeleton" aria-hidden="true" />
      </li>
    </ul>
  </section>
</template>

<style scoped lang="scss">
.dj-suggestions {
  margin-bottom: var(--space-4);

  &__title {
    margin: 0 0 var(--space-2);
    font-size: 0.9375rem;
  }

  &__list {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: var(--space-1) var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    box-sizing: border-box;
    width: 100%;
    height: 48px;
    padding: 4px;
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    color: var(--color-text-primary);
    font: inherit;
    text-align: left;
    cursor: pointer;

    &:hover:not(:disabled) {
      background: var(--color-surface-hover);
    }

    &:focus-visible {
      outline: 2px solid var(--color-border-focus);
    }

    &:disabled {
      opacity: 0.5;
      cursor: default;
    }
  }

  &__cover {
    flex: none;
    width: 40px;
    height: 40px;
    overflow: hidden;
    border-radius: var(--radius-sm);
  }

  &__names {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  &__name,
  &__muted {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__name {
    font-size: 0.9375rem;
    font-weight: var(--font-weight-medium);
  }

  &__muted {
    margin: 0;
    color: var(--color-text-secondary);
    font-size: 0.8125rem;
  }

  p.dj-suggestions__muted {
    white-space: normal;
  }
}
</style>
