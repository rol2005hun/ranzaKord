<script setup lang="ts">
import { resizeImageUrl } from '@/utils/image';

import {
  WRAPPED_CARD_IMAGE_COUNT,
  WRAPPED_CARD_LIST_SIZE,
  WRAPPED_LIST_SIZE,
  WRAPPED_MIN_COMMUNITY_SIZE,
  WRAPPED_SLIDE_COLORS
} from '../constants/wrapped';

import type {
  StatsCommunity,
  StatsOverview,
  TopArtistAggregated,
  TopTrackAggregated,
  WrappedCardContent,
  WrappedSlideId
} from '../types/stats.types';

import WrappedSlideCommunity from './wrapped/WrappedSlideCommunity.vue';
import WrappedSlideIntro from './wrapped/WrappedSlideIntro.vue';
import WrappedSlideOutro from './wrapped/WrappedSlideOutro.vue';
import WrappedSlideOverview from './wrapped/WrappedSlideOverview.vue';
import WrappedSlideRhythm from './wrapped/WrappedSlideRhythm.vue';
import WrappedSlideTopArtist from './wrapped/WrappedSlideTopArtist.vue';
import WrappedSlideTopArtists from './wrapped/WrappedSlideTopArtists.vue';
import WrappedSlideTopTrack from './wrapped/WrappedSlideTopTrack.vue';
import WrappedSlideTopTracks from './wrapped/WrappedSlideTopTracks.vue';
import WrappedSlideTotalTime from './wrapped/WrappedSlideTotalTime.vue';
import WrappedSlideTwin from './wrapped/WrappedSlideTwin.vue';

interface Props {
  year: number;
  topTracks: TopTrackAggregated[];
  topArtists: TopArtistAggregated[];
  totalListeningSeconds: number;
  overview: StatsOverview;
  community: StatsCommunity;
}

const props = defineProps<Props>();
const emit = defineEmits<{ close: [] }>();

const COVER_SIZE = 480;
const ARTIST_IMAGE_SIZE = 720;
const SWIPE_DISTANCE = 50;
const SWIPE_DRIFT = 80;

const { t } = useI18n({ useScope: 'global' });
const { currentTrack, isPlaying, playQueue, togglePlay } = usePlayer();
const { formatListenTime } = useWrappedFormat();
const { images: artistImages, load: loadArtistImages } = useArtistImages();

const rootRef = ref<HTMLElement | null>(null);
const currentIndex = ref(0);
const direction = ref<'next' | 'prev'>('next');
const touchStart = { x: 0, y: 0 };
let previouslyFocused: Element | null = null;

const topArtist = computed(() => props.topArtists[0]);
const topTrack = computed(() => props.topTracks[0]);
const topArtistImage = computed(() =>
  topArtist.value
    ? resizeImageUrl(artistImages.value[topArtist.value.name], ARTIST_IMAGE_SIZE)
    : undefined
);
const rhythm = computed(() =>
  typeof props.overview.rhythm?.peakHour === 'number' ? props.overview.rhythm : undefined
);

const playingTrackId = computed<string | null>(() =>
  isPlaying.value ? (currentTrack.value?.videoId ?? null) : null
);

const slideIds = computed<WrappedSlideId[]>(() => {
  const availability: [WrappedSlideId, boolean][] = [
    ['intro', true],
    ['total-time', true],
    ['rhythm', rhythm.value !== undefined],
    ['overview', true],
    ['community', props.community.totalUsers >= WRAPPED_MIN_COMMUNITY_SIZE],
    ['twin', props.community.totalUsers >= WRAPPED_MIN_COMMUNITY_SIZE],
    ['top-artist', topArtist.value !== undefined],
    ['top-artists', props.topArtists.length > 1],
    ['top-track', topTrack.value !== undefined],
    ['top-tracks', props.topTracks.length > 1],
    ['outro', true]
  ];
  return availability.filter(([, isAvailable]) => isAvailable).map(([id]) => id);
});

const currentSlide = computed<WrappedSlideId>(() => slideIds.value[currentIndex.value] ?? 'intro');
const isFirst = computed(() => currentIndex.value === 0);
const isLast = computed(() => currentIndex.value === slideIds.value.length - 1);

const coverUrls = computed<string[]>(() => {
  const urls = props.topTracks.map((track) => resizeImageUrl(track.thumbnailUrl, COVER_SIZE));
  return [...new Set(urls.filter((url): url is string => Boolean(url)))];
});

const card = computed<WrappedCardContent>(() => ({
  title: t('stats.wrapped.outro.cardTitle', { year: props.year }),
  total: formatListenTime(props.totalListeningSeconds),
  imageUrls: coverUrls.value.slice(0, WRAPPED_CARD_IMAGE_COUNT),
  columns: [
    {
      heading: t('stats.wrapped.outro.artists'),
      items: props.topArtists.slice(0, WRAPPED_CARD_LIST_SIZE).map((artist) => artist.name)
    },
    {
      heading: t('stats.wrapped.outro.tracks'),
      items: props.topTracks.slice(0, WRAPPED_CARD_LIST_SIZE).map((track) => track.title)
    }
  ]
}));

watch(
  () => [props.topArtists, props.community.musicTwin] as const,
  ([artists, twin]) =>
    loadArtistImages([
      ...new Set([
        ...artists.slice(0, WRAPPED_LIST_SIZE).map((artist) => artist.name),
        ...(twin?.sharedArtists ?? [])
      ])
    ]),
  { immediate: true }
);

function goTo(index: number): void {
  if (index < 0 || index >= slideIds.value.length || index === currentIndex.value) return;
  direction.value = index > currentIndex.value ? 'next' : 'prev';
  currentIndex.value = index;
}

function next(): void {
  goTo(currentIndex.value + 1);
}

function prev(): void {
  goTo(currentIndex.value - 1);
}

function close(): void {
  emit('close');
}

function playFrom(index: number): void {
  if (currentTrack.value?.videoId === props.topTracks[index]?.trackId) {
    togglePlay();
    return;
  }
  playQueue(
    props.topTracks.map((track) => ({
      videoId: track.trackId,
      title: track.title,
      artist: track.artist,
      thumbnailUrl: track.thumbnailUrl || '',
      durationSeconds: track.durationSeconds
    })),
    index
  );
}

function playAll(): void {
  playFrom(0);
  close();
}

function keepFocusInside(event: KeyboardEvent): void {
  const buttons = [
    ...(rootRef.value?.querySelectorAll<HTMLElement>(
      'a[href]:not([tabindex="-1"]), button:not(:disabled):not([tabindex="-1"])'
    ) ?? [])
  ];
  const first = buttons[0];
  const last = buttons[buttons.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || active === rootRef.value)) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first?.focus();
  }
}

function onKeyDown(event: KeyboardEvent): void {
  const isOnButton = event.target instanceof HTMLButtonElement;
  if (event.key === 'ArrowRight' || (event.key === ' ' && !isOnButton)) {
    event.preventDefault();
    next();
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault();
    prev();
  } else if (event.key === 'Escape') {
    close();
  } else if (event.key === 'Tab') {
    keepFocusInside(event);
  }
}

function onTouchStart(event: TouchEvent): void {
  touchStart.x = event.touches[0]?.clientX ?? 0;
  touchStart.y = event.touches[0]?.clientY ?? 0;
}

function onTouchEnd(event: TouchEvent): void {
  const deltaX = (event.changedTouches[0]?.clientX ?? 0) - touchStart.x;
  const deltaY = (event.changedTouches[0]?.clientY ?? 0) - touchStart.y;
  if (Math.abs(deltaX) <= SWIPE_DISTANCE || Math.abs(deltaY) >= SWIPE_DRIFT) return;
  if (deltaX < 0) next();
  else prev();
}

onMounted(() => {
  previouslyFocused = document.activeElement;
  document.addEventListener('keydown', onKeyDown);
  document.body.style.overflow = 'hidden';
  rootRef.value?.focus();
});

onUnmounted(() => {
  document.removeEventListener('keydown', onKeyDown);
  document.body.style.overflow = '';
  if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
});
</script>

<template>
  <Teleport to="body">
    <div
      id="wrapped-experience"
      ref="rootRef"
      class="wrapped-experience"
      data-theme="black"
      :style="{ '--slide-bg': WRAPPED_SLIDE_COLORS[currentSlide] }"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      :aria-label="$t('stats.wrapped.dialogLabel')"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd">
      <div class="wrapped-experience__top">
        <button
          v-for="(slide, index) in slideIds"
          :key="slide"
          type="button"
          class="wrapped-experience__segment"
          :class="{ 'wrapped-experience__segment--done': index <= currentIndex }"
          :aria-label="$t('stats.wrapped.goTo', { index: index + 1 })"
          :aria-current="index === currentIndex ? 'step' : undefined"
          @click="goTo(index)" />
        <button
          id="wrapped-close-x"
          type="button"
          class="wrapped-experience__close"
          :aria-label="$t('stats.wrapped.close')"
          @click="close">
          <AppIcon name="ph:x-bold" />
        </button>
      </div>

      <div class="wrapped-experience__stage" aria-live="polite">
        <Transition :name="`wrapped-${direction}`">
          <div
            :key="currentSlide"
            class="wrapped-experience__slide"
            :style="{ '--slide-bg': WRAPPED_SLIDE_COLORS[currentSlide] }">
            <WrappedSlideIntro
              v-if="currentSlide === 'intro'"
              :year="year"
              :total-seconds="totalListeningSeconds"
              :overview="overview"
              :image-urls="coverUrls"
              @start="next" />
            <WrappedSlideTotalTime
              v-else-if="currentSlide === 'total-time'"
              :year="year"
              :total-seconds="totalListeningSeconds"
              :monthly-seconds="overview.rhythm?.monthlyListenSeconds"
              :tracked-since="overview.rhythm?.trackedSince" />
            <WrappedSlideRhythm v-else-if="currentSlide === 'rhythm' && rhythm" :rhythm="rhythm" />
            <WrappedSlideOverview v-else-if="currentSlide === 'overview'" :overview="overview" />
            <WrappedSlideCommunity
              v-else-if="currentSlide === 'community'"
              :community="community"
              :user-listen-seconds="totalListeningSeconds" />
            <WrappedSlideTwin
              v-else-if="currentSlide === 'twin'"
              :twin="community.musicTwin"
              :artist-images="artistImages" />
            <WrappedSlideTopArtist
              v-else-if="currentSlide === 'top-artist' && topArtist"
              :artist="topArtist"
              :artist-image-url="topArtistImage"
              :small-image-url="artistImages[topArtist.name]"
              :community-percent="community.topArtistPercentile" />
            <WrappedSlideTopArtists
              v-else-if="currentSlide === 'top-artists'"
              :artists="topArtists"
              :artist-images="artistImages" />
            <WrappedSlideTopTrack
              v-else-if="currentSlide === 'top-track' && topTrack"
              :track="topTrack"
              :binge-record="overview.bingeRecord"
              :is-playing="topTrack.trackId === playingTrackId"
              @play="playFrom(0)" />
            <WrappedSlideTopTracks
              v-else-if="currentSlide === 'top-tracks'"
              :tracks="topTracks"
              :playing-track-id="playingTrackId"
              @play="playFrom" />
            <WrappedSlideOutro v-else-if="currentSlide === 'outro'" :card="card" @play="playAll" />
          </div>
        </Transition>
      </div>

      <nav v-if="!isFirst" class="wrapped-experience__nav">
        <button
          id="wrapped-prev-btn"
          type="button"
          class="wrapped-experience__nav-btn wrapped-experience__nav-btn--prev"
          :aria-label="$t('stats.wrapped.prev')"
          @click="prev">
          <AppIcon name="ph:caret-left-bold" />
        </button>
        <button
          v-if="!isLast"
          id="wrapped-next-btn"
          type="button"
          class="wrapped-experience__nav-btn"
          :aria-label="$t('stats.wrapped.next')"
          @click="next">
          <AppIcon name="ph:caret-right-bold" />
        </button>
      </nav>
    </div>
  </Teleport>
</template>

<style scoped lang="scss">
.wrapped-experience {
  --slide-fg: var(--color-text-primary);
  --slide-control: color-mix(in srgb, var(--color-bg) 28%, transparent);
  --slide-card: var(--color-text-primary);
  --slide-card-text: var(--color-bg);
  --cover-fallback-bg: color-mix(in srgb, var(--slide-fg) 18%, transparent);
  --cover-fallback-color: var(--slide-fg);
  --skeleton-base: color-mix(in srgb, var(--slide-fg) 12%, transparent);
  --skeleton-highlight: color-mix(in srgb, var(--slide-fg) 22%, transparent);

  position: fixed;
  inset: var(--titlebar-height, 0px) 0 0;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  container: wrapped / size;
  background: var(--slide-bg);
  color: var(--slide-fg);
  outline: none;
  transition: background-color 0.45s ease;

  &__top {
    position: relative;
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: calc(20px + var(--safe-area-top, 0px)) 28px 20px;
    background: linear-gradient(var(--slide-control), transparent);
  }

  &__segment {
    position: relative;
    flex: 1;
    height: 24px;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    cursor: pointer;

    &::before {
      content: '';
      position: absolute;
      inset: 10px 0;
      border-radius: 2px;
      background: currentColor;
      opacity: 0.3;
      transition: opacity 0.25s ease;
    }

    &:hover::before {
      opacity: 0.6;
    }

    &--done::before,
    &--done:hover::before {
      opacity: 1;
    }
  }

  &__close {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-control);
    background: none;
    color: inherit;
    font-size: 20px;
    cursor: pointer;

    &:hover {
      background: var(--slide-control);
    }
  }

  &__stage {
    position: relative;
    flex: 1;
    min-height: 0;
  }

  &__slide {
    position: absolute;
    inset: 0;
  }

  &__nav {
    position: absolute;
    right: 28px;
    bottom: calc(28px + var(--safe-area-bottom, 0px));
    z-index: 3;
    display: flex;
    gap: 8px;
  }

  &__nav-btn {
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--slide-card);
    color: var(--slide-card-text);
    font-size: 20px;
    cursor: pointer;

    &--prev {
      background: var(--slide-control);
      color: var(--slide-fg);
    }
  }

  :deep(a:focus-visible),
  :deep(button:focus-visible) {
    outline: 2px solid var(--slide-fg);
    outline-offset: 3px;
  }
}

.wrapped-experience.wrapped-fade-enter-active {
  transition: opacity 0.25s ease;
}

.wrapped-experience.wrapped-fade-leave-active {
  pointer-events: none;
  transition: opacity 0.15s ease;
}

.wrapped-experience.wrapped-fade-enter-from,
.wrapped-experience.wrapped-fade-leave-to {
  opacity: 0;
}

@container wrapped (max-width: 700px) {
  .wrapped-experience {
    &__top {
      gap: 4px;
      padding: calc(14px + var(--safe-area-top, 0px)) 14px 14px 18px;
    }

    &__nav {
      right: 24px;
      bottom: calc(24px + var(--safe-area-bottom, 0px));
      left: 24px;
      justify-content: space-between;
    }
  }
}

.wrapped-next-enter-active,
.wrapped-next-leave-active,
.wrapped-prev-enter-active,
.wrapped-prev-leave-active {
  transition:
    opacity 0.35s ease,
    transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.wrapped-next-enter-from,
.wrapped-prev-leave-to {
  opacity: 0;
  transform: translateX(6%);
}

.wrapped-next-leave-to,
.wrapped-prev-enter-from {
  opacity: 0;
  transform: translateX(-6%);
}

@media (prefers-reduced-motion: reduce) {
  .wrapped-experience,
  .wrapped-next-enter-active,
  .wrapped-next-leave-active,
  .wrapped-prev-enter-active,
  .wrapped-prev-leave-active {
    transition: none;
  }
}
</style>
