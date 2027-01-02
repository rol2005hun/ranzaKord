<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';
import { countFittingRows, getVisibleBottom } from '@/utils/skeletonRows';

import { formatClock } from '../utils/formatClock';

import type { CatalogGroup, CatalogResults, CrateItem, CrateMode, DeckId } from '../types/dj.types';
import type { Track } from '@/features/player/types/player.types';

import DjPlan from './DjPlan.vue';
import DjSuggestions from './DjSuggestions.vue';
import AppSongLink from '@/components/shared/SongLink.vue';

interface Props {
  mode?: CrateMode;
}

const props = withDefaults(defineProps<Props>(), { mode: 'table' });

const emit = defineEmits<{
  load: [deck: DeckId];
}>();

const DECKS: DeckId[] = ['a', 'b'];
const GROUPS: CatalogGroup[] = ['others', 'videos'];
const ROW_HEIGHT = 60;
const EXTRA_ROWS = 6;
const SCROLL_STOP_MS = 200;
const SEARCH_MS = 300;
const PLACEHOLDER_PREFIX = 'placeholder-';

const { t, n } = useI18n({ useScope: 'global' });
const store = useDjStore();
const library = useDjLibraryStore();
const dj = useDjControls();
const crate = useDjCrate();
const autoMix = useDjAutoMix();
const toast = useToast();
const search = ref('');
const foundIds = ref<string[]>([]);
const catalog = ref<CatalogResults>({ others: [], videos: [] });
const isSearching = ref(false);
const closedGroups = useLocalStorage<CatalogGroup[]>('dj-closed-groups', []);
const listRef = ref<HTMLElement | null>(null);
const scrollTop = ref(0);
const { height: listHeight } = useElementSize(listRef);
const { height: windowHeight } = useWindowSize();
const roomForRows = ref(0);

const visibleItems = computed<CrateItem[]>(() => {
  const words = search.value.trim().toLowerCase();
  if (!words) return crate.items.value;
  const found = new Set(foundIds.value);
  return crate.items.value.filter(
    ({ videoId, track }) =>
      found.has(videoId) ||
      (track && `${track.title} ${track.artist}`.toLowerCase().includes(words))
  );
});

const foundGroups = computed(() => {
  const shown = new Set(visibleItems.value.map(({ videoId }) => videoId));
  return GROUPS.map((group) => {
    const tracks = catalog.value[group].filter(({ videoId }) => !shown.has(videoId));
    tracks.forEach(({ videoId }) => shown.add(videoId));
    return { group, tracks };
  }).filter(({ tracks }) => tracks.length > 0);
});

const entries = computed<(CrateItem | CatalogGroup)[]>(() => {
  if (crate.isLoading.value && visibleItems.value.length === 0) return createPlaceholders(0);
  if (isSearching.value && foundGroups.value.length === 0) {
    return [
      ...visibleItems.value,
      'others',
      ...(isClosed('others') ? [] : createPlaceholders(visibleItems.value.length + 1))
    ];
  }
  const found = foundGroups.value.flatMap(({ group, tracks }) => [
    group,
    ...(isClosed(group) ? [] : tracks.map((track) => crate.toItem(track.videoId, track)))
  ]);
  return [...visibleItems.value, ...found];
});

const hasPlan = computed(() => !search.value.trim() && library.plannedTracks.length > 0);
const planNumbers = computed(
  () => new Map(library.plannedTracks.map(({ videoId }, index) => [videoId, index + 1]))
);
const hasSuggestions = computed(
  () => !hasPlan.value && !search.value.trim() && store.decks[store.liveDeck].features !== null
);
const canPick = computed(
  () => !autoMix.isMixing.value && !(store.decks.a.isPlaying && store.decks.b.isPlaying)
);
const columnCount = computed(() => ({ table: 6, panel: 3, sheet: 2 })[props.mode]);
const isCompact = computed(() => props.mode !== 'table');
const firstRow = computed(() => {
  const first = Math.floor(scrollTop.value / ROW_HEIGHT) - EXTRA_ROWS;
  return Math.max(0, Math.min(first, entries.value.length - 1));
});
const rows = computed(() => {
  const count = Math.ceil(listHeight.value / ROW_HEIGHT) + EXTRA_ROWS * 2;
  return entries.value.slice(firstRow.value, firstRow.value + count);
});
const heightAbove = computed(() => firstRow.value * ROW_HEIGHT);
const heightBelow = computed(
  () => (entries.value.length - firstRow.value - rows.value.length) * ROW_HEIGHT
);

const missingIds = computed(() =>
  rows.value.flatMap((item) =>
    typeof item !== 'string' && !item.track && !item.videoId.startsWith(PLACEHOLDER_PREFIX)
      ? item.videoId
      : []
  )
);

function createPlaceholders(rowsAbove: number): CrateItem[] {
  const count = countFittingRows(roomForRows.value - rowsAbove * ROW_HEIGHT, ROW_HEIGHT);
  return Array.from({ length: count }, (_, index) =>
    crate.toItem(`${PLACEHOLDER_PREFIX}${index}`, null)
  );
}

function measureRoom(): void {
  const list = listRef.value;
  if (!list) return;
  const headHeight = list.querySelector('thead')?.clientHeight ?? 0;
  roomForRows.value = getVisibleBottom(list) - list.getBoundingClientRect().top - headHeight;
}

function isClosed(group: CatalogGroup): boolean {
  return closedGroups.value.includes(group);
}

function toggleGroup(group: CatalogGroup): void {
  closedGroups.value = isClosed(group)
    ? closedGroups.value.filter((id) => id !== group)
    : [...closedGroups.value, group];
}

function getGroupSize(group: CatalogGroup): number {
  return foundGroups.value.find((found) => found.group === group)?.tracks.length ?? 0;
}

function updateScrollTop(): void {
  scrollTop.value = listRef.value?.scrollTop ?? 0;
}

watch(listRef, updateScrollTop);
watch([listRef, listHeight, windowHeight], measureRoom, { flush: 'post' });

watch([search, () => store.sourceId], () => {
  listRef.value?.scrollTo({ top: 0 });
  scrollTop.value = 0;
  foundIds.value = [];
  catalog.value = { others: [], videos: [] };
  isSearching.value = search.value.trim() !== '';
});

watchDebounced(
  [search, () => store.sourceId],
  async ([words, sourceId]) => {
    const isOutdated = (): boolean => words !== search.value || sourceId !== store.sourceId;
    if (isOutdated()) return;
    const text = words.trim();
    const findOwn = async (): Promise<void> => {
      const ids = await crate.findIds(text);
      if (!isOutdated()) foundIds.value = ids;
    };
    const findOthers = async (): Promise<void> => {
      try {
        const results = await crate.searchCatalog(text);
        if (!isOutdated()) catalog.value = results;
      } catch {
        if (!isOutdated()) toast.info(t('dj.crate.searchFailed'));
      }
    };
    await Promise.all([findOwn(), findOthers()]);
    if (isOutdated()) return;
    isSearching.value = false;
  },
  { debounce: SEARCH_MS }
);

watchDebounced(
  () => missingIds.value.join(),
  () => crate.loadTracks(missingIds.value),
  { debounce: SCROLL_STOP_MS, immediate: true }
);

function onLoad(deck: DeckId, track: Track): void {
  void dj.load(deck, track);
  emit('load', deck);
}

function togglePlanned(track: Track): void {
  if (planNumbers.value.has(track.videoId)) library.removePlanned(track.videoId);
  else library.addPlanned(track);
}

function onPick(track: Track): void {
  onLoad(store.liveDeck === 'a' ? 'b' : 'a', track);
}

function formatBpm({ features }: CrateItem): string {
  return features ? n(features.bpm, { maximumFractionDigits: 0 }) : '–';
}

function getFacts(item: CrateItem): string {
  const { features, match } = item;
  if (props.mode !== 'sheet' || !features) return '';
  const fit = match === 'unknown' ? '' : t(`dj.match.${match}`);
  return [`${formatBpm(item)} ${t('dj.deck.bpm')}`, features.key, fit].filter(Boolean).join(', ');
}
</script>

<template>
  <section class="dj-crate" :class="`dj-crate--${mode}`" :aria-label="$t('dj.crate.title')">
    <header v-if="mode !== 'sheet'" class="dj-crate__header">
      <div class="dj-crate__heading">
        <h2 class="dj-crate__title">{{ $t('dj.crate.title') }}</h2>
        <span class="dj-crate__count">
          {{ $t('dj.crate.count', { count: store.crateIds.length }, store.crateIds.length) }}
        </span>
      </div>
      <div class="dj-crate__source">
        <AppSelect
          :model-value="store.sourceId"
          :options="crate.sources.value"
          @update:model-value="crate.loadSource(String($event))" />
      </div>
    </header>

    <div class="dj-crate__tools">
      <div v-if="mode === 'sheet'" class="dj-crate__source">
        <AppSelect
          :model-value="store.sourceId"
          :options="crate.sources.value"
          @update:model-value="crate.loadSource(String($event))" />
      </div>
      <AppSearchInput
        v-model="search"
        class="dj-crate__search"
        :placeholder="$t('dj.crate.search')" />
    </div>

    <DjPlan v-if="hasPlan" :disabled="!canPick" @pick="onPick" />
    <DjSuggestions v-if="hasSuggestions" :disabled="!canPick" @pick="onPick" />

    <p v-if="entries.length === 0" class="dj-crate__empty">
      {{ $t(search ? 'dj.crate.noResults' : 'dj.crate.empty') }}
    </p>
    <div
      v-else
      ref="listRef"
      class="dj-crate__list"
      :aria-busy="isSearching || crate.isLoading.value"
      @scroll.passive="updateScrollTop">
      <table class="dj-crate__table" :aria-rowcount="entries.length + 1">
        <thead>
          <tr>
            <th scope="col">{{ $t('dj.crate.track') }}</th>
            <th v-if="!isCompact" scope="col" class="dj-crate__number">
              {{ $t('dj.deck.bpm') }}
            </th>
            <th v-if="mode === 'panel'" scope="col">{{ $t('dj.crate.match') }}</th>
            <th v-if="!isCompact" scope="col">{{ $t('dj.crate.key') }}</th>
            <th v-if="!isCompact" scope="col">{{ $t('dj.crate.match') }}</th>
            <th v-if="!isCompact" scope="col" class="dj-crate__number">
              {{ $t('dj.crate.length') }}
            </th>
            <th scope="col" class="dj-crate__number">{{ $t('dj.crate.load') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="heightAbove > 0" aria-hidden="true" :style="{ height: `${heightAbove}px` }" />
          <template
            v-for="(item, index) in rows"
            :key="typeof item === 'string' ? item : item.videoId">
            <tr v-if="typeof item === 'string'" :style="{ height: `${ROW_HEIGHT}px` }">
              <th :colspan="columnCount" scope="rowgroup" class="dj-crate__group">
                <button
                  type="button"
                  class="dj-crate__toggle"
                  :aria-expanded="!isClosed(item)"
                  @click="toggleGroup(item)">
                  <span>{{ $t(`dj.crate.${item}`) }}</span>
                  <span v-if="getGroupSize(item)" class="dj-crate__count">
                    {{ n(getGroupSize(item)) }}
                  </span>
                  <span
                    class="dj-crate__chevron"
                    :class="{ 'dj-crate__chevron--closed': isClosed(item) }"
                    aria-hidden="true">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg">
                      <path
                        d="M4 6L8 10L12 6"
                        stroke="currentColor"
                        stroke-width="1.5"
                        stroke-linecap="round"
                        stroke-linejoin="round" />
                    </svg>
                  </span>
                </button>
              </th>
            </tr>
            <tr v-else :aria-rowindex="firstRow + index + 2" :style="{ height: `${ROW_HEIGHT}px` }">
              <td class="dj-crate__track">
                <div v-if="item.track" class="dj-crate__track-content">
                  <AppCoverImage
                    class="dj-crate__cover"
                    :src="resizeImageUrl(item.track.thumbnailUrl, IMAGE_SIZE.thumb)" />
                  <div class="dj-crate__names">
                    <p class="dj-crate__name">
                      <AppSongLink :video-id="item.videoId" :title="item.track.title" />
                    </p>
                    <p class="dj-crate__artist">
                      <template v-if="getFacts(item)">{{ getFacts(item) }}</template>
                      <AppTrackArtists v-else :track="item.track" />
                    </p>
                  </div>
                </div>
                <div v-else class="dj-crate__track-content" aria-hidden="true">
                  <div class="dj-crate__cover app-skeleton" />
                  <div class="dj-crate__names dj-crate__names--loading">
                    <div class="dj-crate__line app-skeleton" />
                    <div class="dj-crate__line dj-crate__line--short app-skeleton" />
                  </div>
                </div>
              </td>
              <td v-if="mode === 'panel'" class="dj-crate__facts">
                <template v-if="item.features">
                  <p class="dj-crate__name">
                    {{ formatBpm(item) }} {{ $t('dj.deck.bpm')
                    }}{{ item.features.key ? `, ${item.features.key}` : '' }}
                  </p>
                  <p v-if="item.match !== 'unknown'" class="dj-crate__artist">
                    {{ $t(`dj.match.${item.match}`) }}
                  </p>
                </template>
                <div v-else-if="!item.track" class="dj-crate__line app-skeleton" />
                <span v-else class="dj-crate__artist" :title="$t('dj.match.unknown')">–</span>
              </td>
              <td v-if="!isCompact" class="dj-crate__number">{{ formatBpm(item) }}</td>
              <td v-if="!isCompact">{{ item.features?.key || '–' }}</td>
              <td
                v-if="!isCompact"
                class="dj-crate__match"
                :class="{ 'dj-crate__match--perfect': item.match === 'perfect' }">
                {{ item.features && item.match === 'unknown' ? '–' : $t(`dj.match.${item.match}`) }}
              </td>
              <td v-if="!isCompact" class="dj-crate__number dj-crate__length">
                {{ item.track ? formatClock(item.track.durationSeconds) : '–' }}
              </td>
              <td>
                <div v-if="item.track" class="dj-crate__buttons">
                  <button
                    type="button"
                    class="dj-crate__load"
                    :class="{ 'dj-crate__load--planned': planNumbers.has(item.videoId) }"
                    :aria-pressed="planNumbers.has(item.videoId)"
                    :aria-label="$t('dj.plan.add', { title: item.track.title })"
                    :data-tooltip="
                      $t(planNumbers.has(item.videoId) ? 'dj.plan.removeHint' : 'dj.plan.addHint')
                    "
                    @click="togglePlanned(item.track)">
                    <template v-if="planNumbers.has(item.videoId)">
                      {{ n(planNumbers.get(item.videoId) ?? 0) }}
                    </template>
                    <AppIcon v-else name="ph:plus" />
                  </button>
                  <button
                    v-for="id in DECKS"
                    :key="id"
                    type="button"
                    class="dj-crate__load"
                    :aria-label="
                      $t('dj.crate.loadTo', { title: item.track.title, deck: id.toUpperCase() })
                    "
                    @click="onLoad(id, item.track)">
                    {{ id.toUpperCase() }}
                  </button>
                </div>
                <div v-else class="dj-crate__buttons" aria-hidden="true">
                  <div v-for="bone in 3" :key="bone" class="dj-crate__button-bone app-skeleton" />
                </div>
              </td>
            </tr>
          </template>
          <tr v-if="heightBelow > 0" aria-hidden="true" :style="{ height: `${heightBelow}px` }" />
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped lang="scss">
.dj-crate {
  display: flex;
  flex-direction: column;
  min-width: 0;
  box-sizing: border-box;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    margin-bottom: var(--space-3);
  }

  &__heading {
    flex: none;
  }

  &__count {
    flex: none;
    color: var(--color-text-secondary);
    font-size: 0.8125rem;
  }

  &__list {
    max-height: 70vh;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  &__title {
    margin: 0;
    font-size: var(--text-section);
    line-height: 1.2;
  }

  &__match {
    white-space: nowrap;
  }

  &__table &__group {
    border-bottom: 0;
    color: var(--color-text-primary);
    font-size: 0.9375rem;
    font-weight: var(--font-weight-semibold);
    vertical-align: bottom;
  }

  &__toggle {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  &__chevron {
    display: grid;
    margin-left: auto;
    color: var(--color-text-secondary);
    transition: transform 0.2s ease;

    &--closed {
      transform: rotate(-90deg);
    }

    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  }

  &__toggle:hover &__chevron {
    color: var(--color-text-primary);
  }

  &__tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
  }

  &__source {
    flex: 0 1 220px;
    min-width: 0;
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
      box-sizing: border-box;
    }

    th {
      border-bottom: 1px solid var(--color-border);
      color: var(--color-text-secondary);
      font-size: 0.8125rem;
      font-weight: var(--font-weight-normal);
      white-space: nowrap;
    }

    td {
      padding-block: 0;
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

    &--loading {
      flex: 1;
    }
  }

  &__line {
    width: 70%;
    height: 14px;
    border-radius: var(--radius-sm);

    &--short {
      width: 45%;
      height: 11px;
      margin-top: 6px;
    }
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

  &__button-bone {
    width: 40px;
    height: 40px;
    border-radius: var(--radius-lg);
  }

  &__load {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: var(--radius-lg);
    background: var(--color-surface-raised);
    color: var(--color-text-primary);
    font: inherit;
    font-weight: var(--font-weight-semibold);
    cursor: pointer;

    &:hover,
    &--planned {
      background: var(--color-text-primary);
      color: var(--color-bg);
    }
  }

  &--panel {
    min-height: 0;
    padding: var(--space-4);
    border-radius: var(--radius-xl);
    background: var(--card-surface, var(--color-surface));
  }

  &--panel &__list {
    flex: 1;
    min-height: 0;
    max-height: none;
  }

  &--panel &__facts {
    width: 28%;
    max-width: 0;
  }

  &--panel &__load,
  &--panel &__button-bone {
    width: 34px;
    padding: 0;
    height: 40px;
  }

  &--sheet &__list {
    max-height: 55vh;
  }

  &--sheet &__source {
    flex-basis: 100%;
  }

  &--panel &__table,
  &--sheet &__table {
    th,
    td {
      padding-inline: 4px;
    }
  }

  &--sheet &__track {
    width: 100%;
  }

  &--panel &__buttons,
  &--sheet &__buttons {
    gap: var(--space-1);
  }
}
</style>
