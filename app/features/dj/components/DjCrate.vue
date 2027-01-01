<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import { formatClock } from '../utils/formatClock';

import type { CrateItem, DeckId } from '../types/dj.types';

interface Props {
  isCompact?: boolean;
}

const props = withDefaults(defineProps<Props>(), { isCompact: false });

const emit = defineEmits<{
  load: [deck: DeckId];
}>();

const DECKS: DeckId[] = ['a', 'b'];

const { t, n } = useI18n({ useScope: 'global' });
const store = useDjStore();
const dj = useDj();
const crate = useDjCrate();
const search = ref('');

const visibleItems = computed<CrateItem[]>(() => {
  const words = search.value.trim().toLowerCase();
  if (!words) return crate.items.value;
  return crate.items.value.filter(({ track }) =>
    `${track.title} ${track.artist}`.toLowerCase().includes(words)
  );
});

function onLoad(deck: DeckId, { track }: CrateItem): void {
  void dj.load(deck, track);
  emit('load', deck);
}

function formatBpm({ features }: CrateItem): string {
  return features ? n(features.bpm, { maximumFractionDigits: 0 }) : '–';
}

function getSubtitle(item: CrateItem): string {
  const { track, features, match } = item;
  if (!props.isCompact || !features) return track.artist;
  return [`${formatBpm(item)} ${t('dj.deck.bpm')}`, features.key, t(`dj.match.${match}`)]
    .filter(Boolean)
    .join(', ');
}
</script>

<template>
  <section
    class="dj-crate"
    :class="{ 'dj-crate--compact': isCompact }"
    :aria-label="$t('dj.crate.title')">
    <h2 v-if="!isCompact" class="dj-crate__title">{{ $t('dj.crate.title') }}</h2>

    <div class="dj-crate__tools">
      <div class="dj-crate__source">
        <AppSelect
          :model-value="store.sourceId"
          :options="crate.sources.value"
          @update:model-value="crate.loadSource(String($event))" />
      </div>
      <AppSearchInput
        v-model="search"
        class="dj-crate__search"
        :placeholder="$t('dj.crate.search')" />
      <AppButton
        v-if="crate.isAnalyzing.value"
        variant="secondary"
        size="sm"
        @click="crate.stopAnalysis">
        {{
          $t('dj.crate.stopAnalysis', {
            done: crate.analyzed.value,
            total: crate.toAnalyze.value
          })
        }}
      </AppButton>
      <AppButton
        v-else-if="crate.unknownTracks.value.length > 0"
        variant="secondary"
        size="sm"
        @click="crate.analyzeAll">
        {{ $t('dj.crate.analyze', { count: crate.unknownTracks.value.length }) }}
      </AppButton>
    </div>

    <div v-if="crate.isLoading.value" class="dj-crate__empty"><AppSpinner /></div>
    <p v-else-if="visibleItems.length === 0" class="dj-crate__empty">
      {{ $t(search ? 'dj.crate.noResults' : 'dj.crate.empty') }}
    </p>
    <table v-else class="dj-crate__table">
      <thead>
        <tr>
          <th scope="col">{{ $t('dj.crate.track') }}</th>
          <th v-if="!isCompact" scope="col" class="dj-crate__number">
            {{ $t('dj.deck.bpm') }}
          </th>
          <th v-if="!isCompact" scope="col">{{ $t('dj.crate.key') }}</th>
          <th v-if="!isCompact" scope="col">{{ $t('dj.crate.match') }}</th>
          <th v-if="!isCompact" scope="col" class="dj-crate__number">
            {{ $t('dj.crate.length') }}
          </th>
          <th scope="col" class="dj-crate__number">{{ $t('dj.crate.load') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in visibleItems" :key="item.track.videoId">
          <td class="dj-crate__track">
            <div class="dj-crate__track-content">
              <AppCoverImage
                class="dj-crate__cover"
                :src="resizeImageUrl(item.track.thumbnailUrl, IMAGE_SIZE.thumb)" />
              <div class="dj-crate__names">
                <p class="dj-crate__name">{{ item.track.title }}</p>
                <p class="dj-crate__artist">{{ getSubtitle(item) }}</p>
              </div>
            </div>
          </td>
          <td v-if="!isCompact" class="dj-crate__number">{{ formatBpm(item) }}</td>
          <td v-if="!isCompact">{{ item.features?.key || '–' }}</td>
          <td
            v-if="!isCompact"
            class="dj-crate__match"
            :class="{ 'dj-crate__match--perfect': item.match === 'perfect' }">
            {{ $t(`dj.match.${item.match}`) }}
          </td>
          <td v-if="!isCompact" class="dj-crate__number dj-crate__length">
            {{ formatClock(item.track.durationSeconds) }}
          </td>
          <td>
            <div class="dj-crate__buttons">
              <button
                v-for="id in DECKS"
                :key="id"
                type="button"
                class="dj-crate__load"
                :aria-label="
                  $t('dj.crate.loadTo', { title: item.track.title, deck: id.toUpperCase() })
                "
                @click="onLoad(id, item)">
                {{ id.toUpperCase() }}
              </button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<style scoped lang="scss">
.dj-crate {
  min-width: 0;

  &__title {
    margin: 0 0 var(--space-4);
    font-size: var(--text-section);
  }

  &__match {
    white-space: nowrap;
  }

  &__tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
  }

  &__source {
    width: 220px;
  }

  &__search {
    flex: 1;
    min-width: 180px;
  }

  &__empty {
    display: grid;
    place-items: center;
    margin: 0;
    padding: var(--space-10) var(--space-4);
    color: var(--color-text-secondary);
    text-align: center;
  }

  &__table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.9375rem;

    th,
    td {
      padding: var(--space-2) var(--space-3);
      text-align: left;
    }

    th {
      border-bottom: 1px solid var(--color-border);
      color: var(--color-text-secondary);
      font-size: 0.8125rem;
      font-weight: var(--font-weight-normal);
      white-space: nowrap;
    }

    td {
      border-bottom: 1px solid var(--row-divider, transparent);
    }

    .dj-crate__number {
      font-variant-numeric: tabular-nums;
      text-align: right;
    }
  }

  &__track {
    width: 45%;
    max-width: 0;
  }

  &__track-content {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  &__cover {
    flex: none;
    width: 40px;
    height: 40px;
    overflow: hidden;
    border-radius: var(--radius-sm);
  }

  &__names {
    min-width: 0;
  }

  &__name,
  &__artist {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__name {
    font-weight: var(--font-weight-medium);
  }

  &__artist {
    color: var(--color-text-secondary);
    font-size: 0.8125rem;
  }

  &__match,
  &__length {
    color: var(--color-text-secondary);
  }

  &__match--perfect {
    color: var(--color-text-primary);
    font-weight: var(--font-weight-semibold);
  }

  &__buttons {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }

  &__load {
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: var(--radius-lg);
    background: var(--color-surface-raised);
    color: var(--color-text-primary);
    font: inherit;
    font-weight: var(--font-weight-semibold);
    cursor: pointer;

    &:hover {
      background: var(--color-text-primary);
      color: var(--color-bg);
    }
  }

  &--compact &__source {
    width: 100%;
  }

  &--compact &__table {
    th,
    td {
      padding-inline: 4px;
    }
  }

  &--compact &__track {
    width: 100%;
  }

  &--compact &__buttons {
    gap: var(--space-1);
  }
}
</style>
