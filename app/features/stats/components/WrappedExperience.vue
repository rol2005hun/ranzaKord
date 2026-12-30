<script setup lang="ts">
import type {
  StatsCommunity,
  StatsOverview,
  TopArtistAggregated,
  TopTrackAggregated,
  WrappedSlideId
} from '../types/stats.types';
import type { SearchResult } from '../../search/types/search.types';

import WrappedSlideIntro from './wrapped/WrappedSlideIntro.vue';
import WrappedSlideTotalTime from './wrapped/WrappedSlideTotalTime.vue';
import WrappedSlideRhythm from './wrapped/WrappedSlideRhythm.vue';
import WrappedSlideOverview from './wrapped/WrappedSlideOverview.vue';
import WrappedSlideCommunity from './wrapped/WrappedSlideCommunity.vue';
import WrappedSlideTwin from './wrapped/WrappedSlideTwin.vue';
import WrappedSlideTopArtist from './wrapped/WrappedSlideTopArtist.vue';
import WrappedSlideTopArtists from './wrapped/WrappedSlideTopArtists.vue';
import WrappedSlideTopTrack from './wrapped/WrappedSlideTopTrack.vue';
import WrappedSlideTopTracks from './wrapped/WrappedSlideTopTracks.vue';
import WrappedSlideOutro from './wrapped/WrappedSlideOutro.vue';

interface Props {
  topTracks: TopTrackAggregated[];
  topArtists: TopArtistAggregated[];
  totalListeningSeconds: number;
  overview: StatsOverview;
  community: StatsCommunity;
}

const props = defineProps<Props>();
const emit = defineEmits<{ close: [] }>();

const { playQueue } = usePlayer();
const themeStore = useThemeStore();

const slideIds: WrappedSlideId[] = [
  'intro',
  'total-time',
  'rhythm',
  'overview',
  'community',
  'twin',
  'top-artist',
  'top-artists',
  'top-track',
  'top-tracks',
  'outro'
];

const currentIndex = ref(0);
const direction = ref<'next' | 'prev'>('next');
const isAnimating = ref(false);
const KEY_DURATION = 400;

const artistImages = ref<Record<string, string>>({});
const imagesFetched = ref(false);

watch(
  () => props.topArtists,
  async (artists) => {
    if (!artists || artists.length === 0 || imagesFetched.value) return;
    imagesFetched.value = true;
    for (const artist of artists.slice(0, 5)) {
      if (artistImages.value[artist.name]) continue;
      try {
        const data = await $fetch<SearchResult[]>(
          `/api/search?q=${encodeURIComponent(artist.name)}&type=artist`
        );
        if (Array.isArray(data) && data.length > 0 && data[0]) {
          artistImages.value[artist.name] = data[0].thumbnailUrl;
        }
        await new Promise((resolve) => setTimeout(resolve, 300));
      } catch {
        // Ignore
      }
    }
  },
  { immediate: true }
);

function goTo(index: number, dir: 'next' | 'prev') {
  if (isAnimating.value) return;
  if (index < 0 || index >= slideIds.length) return;
  direction.value = dir;
  isAnimating.value = true;
  currentIndex.value = index;
  setTimeout(() => {
    isAnimating.value = false;
  }, KEY_DURATION + 200); // Wait for the new 600ms animation
}

function next() {
  if (currentIndex.value < slideIds.length - 1) {
    goTo(currentIndex.value + 1, 'next');
  }
}

function prev() {
  if (currentIndex.value > 0) {
    goTo(currentIndex.value - 1, 'prev');
  }
}

function close() {
  emit('close');
}

function playAll() {
  const tracks = props.topTracks.map((t) => ({
    videoId: t.trackId,
    title: t.title,
    artist: t.artist,
    thumbnailUrl: t.thumbnailUrl || '',
    durationSeconds: t.durationSeconds
  }));
  playQueue(tracks, 0);
  close();
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'ArrowRight' || e.key === ' ') {
    e.preventDefault();
    next();
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    prev();
  } else if (e.key === 'Escape') {
    close();
  }
}

let touchStartX = 0;
let touchStartY = 0;

function onTouchStart(e: TouchEvent) {
  touchStartX = e.touches[0]?.clientX ?? 0;
  touchStartY = e.touches[0]?.clientY ?? 0;
}

function onTouchEnd(e: TouchEvent) {
  const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX;
  const dy = Math.abs((e.changedTouches[0]?.clientY ?? 0) - touchStartY);
  if (Math.abs(dx) > 50 && dy < 80) {
    if (dx < 0) next();
    else prev();
  }
}

onMounted(() => {
  document.addEventListener('keydown', onKeyDown);
  document.body.style.overflow = 'hidden';
});

onUnmounted(() => {
  document.removeEventListener('keydown', onKeyDown);
  document.body.style.overflow = '';
});

const currentSlide = computed(() => slideIds[currentIndex.value]);
const topArtist = computed(() => props.topArtists[0]);
const topArtistImage = computed(() =>
  topArtist.value ? (artistImages.value[topArtist.value.name] ?? '') : ''
);
const topTrack = computed(() => props.topTracks[0]);

const slideTransitionName = computed(() =>
  direction.value === 'next' ? 'slide-next' : 'slide-prev'
);
</script>

<template>
  <Teleport to="body">
    <div
      id="wrapped-experience"
      class="wrapped-experience"
      data-theme="black"
      :style="themeStore.darkSurfaceVariables"
      role="dialog"
      aria-modal="true"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd">
      <div class="wrapped-experience__progress" aria-hidden="true">
        <button
          v-for="(slide, idx) in slideIds"
          :key="slide"
          type="button"
          class="wrapped-experience__segment"
          :class="{
            'wrapped-experience__segment--done': idx < currentIndex,
            'wrapped-experience__segment--active': idx === currentIndex
          }"
          @click="goTo(idx, idx > currentIndex ? 'next' : 'prev')" />
      </div>

      <Transition :name="slideTransitionName">
        <div :key="currentSlide" class="wrapped-experience__slide">
          <WrappedSlideIntro v-if="currentSlide === 'intro'" />
          <WrappedSlideTotalTime
            v-else-if="currentSlide === 'total-time'"
            :total-seconds="totalListeningSeconds" />
          <WrappedSlideRhythm
            v-else-if="currentSlide === 'rhythm'"
            :rhythm="props.overview.rhythm"
            :seasons="props.overview.seasons" />
          <WrappedSlideOverview
            v-else-if="currentSlide === 'overview'"
            :overview="props.overview" />
          <WrappedSlideCommunity
            v-else-if="currentSlide === 'community'"
            :community="props.community"
            :user-listen-seconds="totalListeningSeconds" />
          <WrappedSlideTwin v-else-if="currentSlide === 'twin'" :twin="props.community.musicTwin" />
          <WrappedSlideTopArtist
            v-else-if="currentSlide === 'top-artist' && topArtist"
            :artist="topArtist"
            :artist-image-url="topArtistImage"
            :community-percent="props.community.topArtistPercentile" />
          <WrappedSlideTopArtists
            v-else-if="currentSlide === 'top-artists'"
            :artists="topArtists"
            :artist-images="artistImages" />
          <WrappedSlideTopTrack
            v-else-if="currentSlide === 'top-track' && topTrack"
            :track="topTrack"
            :binge-record="props.overview.bingeRecord" />
          <WrappedSlideTopTracks v-else-if="currentSlide === 'top-tracks'" :tracks="topTracks" />
          <WrappedSlideOutro
            v-else-if="currentSlide === 'outro'"
            :on-play-all="playAll"
            :on-close="close" />
        </div>
      </Transition>

      <button
        id="wrapped-close-x"
        class="wrapped-experience__close"
        :aria-label="$t('stats.wrapped.close')"
        :data-tooltip="$t('stats.wrapped.close')"
        data-tooltip-position="bottom"
        @click="close">
        <AppIcon name="ph:x-bold" />
      </button>

      <nav class="wrapped-experience__nav">
        <button
          id="wrapped-prev-btn"
          class="wrapped-experience__nav-btn"
          :disabled="currentIndex === 0"
          :aria-label="$t('stats.wrapped.prev')"
          :data-tooltip="$t('stats.wrapped.prev')"
          @click="prev">
          <AppIcon name="ph:caret-left-bold" />
        </button>

        <div class="wrapped-experience__dots">
          <button
            v-for="(_, i) in slideIds"
            :id="`wrapped-dot-${i}`"
            :key="i"
            class="wrapped-experience__dot"
            :class="{ 'wrapped-experience__dot--active': i === currentIndex }"
            @click="goTo(i, i > currentIndex ? 'next' : 'prev')" />
        </div>

        <button
          id="wrapped-next-btn"
          class="wrapped-experience__nav-btn"
          :disabled="currentIndex === slideIds.length - 1"
          :aria-label="$t('stats.wrapped.next')"
          :data-tooltip="$t('stats.wrapped.next')"
          @click="next">
          <AppIcon name="ph:caret-right-bold" />
        </button>
      </nav>
    </div>
  </Teleport>
</template>

<style scoped lang="scss">
.wrapped-experience {
  position: fixed;
  top: var(--titlebar-height, 0px);
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  background: var(--slide-bg);
  color: var(--slide-fg);
  --slide-bg: var(--color-hero);
  --slide-fg: var(--color-hero-foreground);
  --slide-muted: color-mix(in srgb, var(--slide-fg) 88%, var(--slide-bg));
  --slide-panel: color-mix(in srgb, var(--slide-fg) 8%, transparent);
  --slide-line: color-mix(in srgb, var(--slide-fg) 18%, transparent);

  &__progress {
    position: absolute;
    top: calc(var(--space-3) + var(--safe-area-top, 0px));
    left: var(--space-4);
    right: calc(var(--space-4) + 52px);
    display: flex;
    gap: 6px;
    z-index: 20;
  }

  &__segment {
    flex: 1;
    height: 4px;
    padding: 0;
    border: none;
    border-radius: var(--radius-full);
    background: var(--slide-line);
    cursor: pointer;
    overflow: hidden;
    position: relative;
    transition: background-color 0.25s ease;

    &--done {
      background: var(--slide-fg);
    }

    &--active {
      background: var(--slide-fg);
    }
  }

  &__slide {
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }

  & &__slide > * {
    box-sizing: border-box;
    align-items: safe center;
    padding: var(--space-4) 0 5rem;
    overflow: hidden auto;
  }

  &__close {
    position: absolute;
    top: var(--space-4);
    right: var(--space-4);
    z-index: 10;
    width: 44px;
    height: 44px;
    border-radius: var(--radius-full);
    border: none;
    background: var(--slide-panel);
    color: var(--slide-fg);
    font-size: 1.1rem;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: all 0.2s;
    border: 1px solid var(--slide-line);

    &:hover {
      background: var(--slide-line);
      color: var(--slide-fg);
      transform: scale(1.05);
    }
  }

  &__nav {
    position: absolute;
    bottom: var(--space-6);
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-4);
    z-index: 10;
    padding: 0 var(--space-4);
  }

  &__nav-btn {
    width: 40px;
    height: 40px;
    border-radius: var(--radius-full);
    border: 1px solid var(--slide-line);
    background: var(--slide-panel);
    color: var(--slide-fg);
    font-size: 1rem;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: all 0.2s;

    &:hover:not(:disabled) {
      background: var(--slide-line);
      color: var(--slide-fg);
    }

    &:disabled {
      opacity: 0.25;
      cursor: not-allowed;
    }
  }

  &__dots {
    display: flex;
    gap: var(--space-2);
    align-items: center;
  }

  &__dot {
    width: 8px;
    height: 8px;
    border-radius: var(--radius-full);
    border: none;
    background: color-mix(in srgb, var(--slide-fg) 35%, transparent);
    cursor: pointer;
    transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
    padding: 0;

    &--active {
      width: 24px;
      background: var(--slide-fg);
    }

    &:hover:not(&--active) {
      background: var(--slide-fg);
    }
  }
}

.slide-next-enter-active,
.slide-next-leave-active,
.slide-prev-enter-active,
.slide-prev-leave-active {
  transition: all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
  position: absolute;
  inset: 0;
}

.slide-next-enter-from {
  transform: translateX(15%) scale(0.95);
  opacity: 0;
}

.slide-next-leave-to {
  transform: translateX(-15%) scale(0.95);
  opacity: 0;
}

.slide-prev-enter-from {
  transform: translateX(-15%) scale(0.95);
  opacity: 0;
}

.slide-prev-leave-to {
  transform: translateX(15%) scale(0.95);
  opacity: 0;
}
</style>
