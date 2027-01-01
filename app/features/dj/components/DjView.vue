<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { DeckColors, DeckId, DjMode } from '../types/dj.types';

import DjAutoMix from './DjAutoMix.vue';
import DjCrate from './DjCrate.vue';
import DjDeck from './DjDeck.vue';
import DjMixer from './DjMixer.vue';
import DjRange from './DjRange.vue';
import DjWaves from './DjWaves.vue';

const DECKS: DeckId[] = ['a', 'b'];
const PHONE_WIDTH = 768;

useDjSession();

const store = useDjStore();
const player = usePlayer();
const playerStore = usePlayerStore();
const { width } = useWindowSize();
const isLandscape = useMediaQuery(
  '(max-height: 480px) and (orientation: landscape) and (pointer: coarse)'
);
const colorsA = useDeckColors('a');
const colorsB = useDeckColors('b');
const selected = ref<DeckId>('a');
const isCrateOpen = ref(false);

const mode = computed<DjMode>(() => {
  if (isLandscape.value) return 'landscape';
  return width.value <= PHONE_WIDTH ? 'phone' : 'full';
});
const colors = computed<Record<DeckId, DeckColors>>(() => ({
  a: colorsA.value,
  b: colorsB.value
}));
const visibleDecks = computed(() => (mode.value === 'phone' ? [selected.value] : DECKS));

function getDeckStyle(id: DeckId): Record<string, string> {
  const { accent, onAccent, fill } = colors.value[id];
  return { '--deck-accent': accent, '--deck-on-accent': onAccent, '--deck-fill': fill };
}

function onCrateLoad(id: DeckId): void {
  selected.value = id;
  isCrateOpen.value = false;
}

watch(mode, () => {
  isCrateOpen.value = false;
});
</script>

<template>
  <div class="dj" :class="`dj--${mode}`">
    <header v-if="mode !== 'landscape'" class="dj__header">
      <h1 class="dj__title">{{ $t('dj.title') }}</h1>
      <template v-if="mode === 'full'">
        <label class="dj__volume">
          <AppIcon name="ph:speaker-high" />
          <DjRange
            :model-value="playerStore.volume"
            :label="$t('dj.masterVolume')"
            :value-text="`${Math.round(playerStore.volume * 100)}%`"
            @update:model-value="player.setVolume" />
        </label>
        <DjAutoMix />
      </template>
      <button
        v-else
        type="button"
        class="dj__open-crate"
        :aria-label="$t('dj.crate.open')"
        @click="isCrateOpen = true">
        <AppIcon name="ph:playlist" />
      </button>
    </header>
    <h1 v-else class="dj__hidden-title">{{ $t('dj.title') }}</h1>

    <div class="dj__waves">
      <DjWaves :colors="colors" />
      <button
        v-if="mode === 'landscape'"
        type="button"
        class="dj__open-crate"
        :aria-label="$t('dj.crate.open')"
        @click="isCrateOpen = true">
        <AppIcon name="ph:playlist" />
      </button>
    </div>

    <div v-if="mode === 'phone'" class="dj__tabs" role="group" :aria-label="$t('dj.decks')">
      <button
        v-for="id in DECKS"
        :key="id"
        type="button"
        class="dj__tab"
        :class="{ 'dj__tab--active': selected === id }"
        :style="getDeckStyle(id)"
        :aria-pressed="selected === id"
        @click="selected = id">
        <AppCoverImage
          class="dj__tab-cover"
          :src="resizeImageUrl(store.decks[id].track?.thumbnailUrl, IMAGE_SIZE.thumb)" />
        <span class="dj__tab-text">
          <span class="dj__tab-title">
            {{ store.decks[id].track?.title ?? $t('dj.deck.empty') }}
          </span>
          <span class="dj__tab-deck">{{ $t('dj.deck.name', { deck: id.toUpperCase() }) }}</span>
        </span>
      </button>
    </div>

    <div class="dj__console">
      <DjDeck
        v-for="id in visibleDecks"
        :id="id"
        :key="id"
        :mode="mode"
        :class="`dj__deck-${id}`"
        :style="getDeckStyle(id)" />
      <DjMixer class="dj__mixer" :mode="mode" :selected="selected" :colors="colors" />
    </div>

    <DjCrate v-if="mode === 'full'" class="dj__crate" />
    <AppModal v-else v-model="isCrateOpen" :title="$t('dj.crate.title')" size="lg">
      <DjAutoMix class="dj__sheet-auto" />
      <DjCrate is-compact @load="onCrateLoad" />
    </AppModal>
  </div>
</template>

<style scoped lang="scss">
.dj {
  --deck-plate: var(--color-surface-hover);
  --deck-edge: var(--color-border-hover);
  --deck-dot: #6a6a6a;
  --deck-metal: #c9c9c9;
  --deck-metal-dark: #8a8a8a;

  padding: var(--page-padding);

  &__header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3) var(--space-8);
    margin-bottom: var(--space-5);
  }

  &__title {
    flex: 1;
    margin: 0;
    font-size: var(--text-page);
    line-height: 1.1;
    white-space: nowrap;
  }

  &__hidden-title {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  &__volume {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 180px;
    font-size: 1.25rem;
  }

  &__open-crate {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: var(--radius-lg);
    background: none;
    color: var(--color-text-primary);
    font-size: 1.5rem;
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover);
    }
  }

  &__tabs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
    margin-top: var(--space-3);
  }

  &__tab {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    height: 56px;
    padding: 0 var(--space-2);
    border: 0;
    border-radius: var(--radius-lg);
    background: var(--card-surface, var(--color-surface));
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;

    &--active {
      background: var(--color-surface-raised);
      box-shadow: inset 0 0 0 2px var(--deck-accent);
    }
  }

  &__tab-cover {
    flex: none;
    width: 36px;
    height: 36px;
    overflow: hidden;
    border-radius: var(--radius-sm);
  }

  &__tab-text {
    display: grid;
    min-width: 0;
  }

  &__tab-title {
    overflow: hidden;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__tab-deck {
    color: var(--color-text-secondary);
    font-size: 0.8125rem;
  }

  &__sheet-auto {
    margin-bottom: var(--space-4);
  }

  &--full &__console {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 264px minmax(0, 1fr);
    gap: var(--space-10);
    margin-top: var(--space-6);
  }

  &--full &__deck-a,
  &--landscape &__deck-a {
    order: 1;
  }

  &--full &__mixer,
  &--landscape &__mixer {
    order: 2;
  }

  &--full &__deck-b,
  &--landscape &__deck-b {
    order: 3;
  }

  &--full &__crate {
    margin-top: var(--space-10);
  }

  @container page (max-width: 1080px) {
    &--full &__console {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-6);
    }

    &--full &__mixer {
      order: 4;
      grid-column: 1 / -1;
      justify-self: center;
      width: min(100%, 420px);
      border-width: 1px 0 0;
    }
  }

  &--phone {
    --lane-height: 48px;
  }

  &--phone &__header {
    flex-wrap: nowrap;
    margin-bottom: var(--space-3);
  }

  &--phone &__console {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    margin-top: var(--space-3);
  }

  &--landscape {
    --lane-height: 32px;

    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    box-sizing: border-box;
    height: 100%;
    padding: calc(var(--safe-area-top) + var(--space-2))
      max(env(safe-area-inset-right), var(--space-4)) var(--space-2)
      max(env(safe-area-inset-left), var(--space-4));
  }

  &--landscape &__waves {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-2);
    align-items: center;
  }

  &--landscape &__console {
    display: grid;
    flex: 1;
    grid-template-columns: minmax(0, 1fr) 210px minmax(0, 1fr);
    gap: var(--space-6);
    min-height: 0;
  }
}

[data-theme='light'] .dj {
  --deck-dot: #9a9a9a;
  --deck-metal: #8b8b8b;
  --deck-metal-dark: #4a4a4a;
}

[data-layout='cover'] .dj--full .dj__console {
  gap: var(--space-4);
}

[data-layout='studio'] .dj--full .dj__console {
  gap: 0;
  margin-top: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
}
</style>
