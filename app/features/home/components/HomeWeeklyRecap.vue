<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { WeeklyRecap } from '../types/home.types';

const CLOSED_KEY = 'weekly-recap-closed';

const { t, locale } = useI18n({ useScope: 'global' });
const authStore = useAuthStore();
const player = usePlayer();

const recap = ref<WeeklyRecap | null>(null);
const isClosed = ref(false);

function readClosedWeek(): string | null {
  try {
    return localStorage.getItem(CLOSED_KEY);
  } catch {
    return null;
  }
}

function formatTime(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return minutes < 60
    ? t('home.weekly.minutes', { count: minutes })
    : t('home.weekly.hours', {
        count: (minutes / 60).toLocaleString(locale.value, { maximumFractionDigits: 1 })
      });
}

const comparison = computed(() => {
  if (!recap.value || recap.value.previousSeconds < 60) return '';
  const difference = recap.value.seconds - recap.value.previousSeconds;
  if (Math.abs(difference) < 60) return t('home.weekly.same');
  return t(difference > 0 ? 'home.weekly.more' : 'home.weekly.less', {
    time: formatTime(Math.abs(difference))
  });
});

function close(): void {
  isClosed.value = true;
  try {
    localStorage.setItem(CLOSED_KEY, recap.value?.week ?? '');
  } catch {
    void 0;
  }
}

function playTopTrack(): void {
  const track = recap.value?.topTrack;
  if (!track) return;
  const { id, title, artist, thumbnailUrl, durationSeconds = 0 } = track;
  player.playQueue([{ videoId: id, title, artist, thumbnailUrl, durationSeconds }], 0);
}

onMounted(async () => {
  if (!authStore.currentUser || authStore.currentUser.isDemo) return;
  try {
    const loaded = await $fetch<WeeklyRecap | null>(useApiUrl('/api/home/weekly'), {
      headers: getAuthHeaders()
    });
    if (loaded?.week && loaded.week !== readClosedWeek()) recap.value = loaded;
  } catch {
    recap.value = null;
  }
});
</script>

<template>
  <section v-if="recap && !isClosed" class="weekly-recap" :aria-label="$t('home.weekly.title')">
    <header class="weekly-recap__header">
      <h2 class="weekly-recap__title">{{ $t('home.weekly.title') }}</h2>
      <button
        type="button"
        class="weekly-recap__close"
        :aria-label="$t('core.actions.close')"
        @click="close">
        <AppIcon name="ph:x" />
      </button>
    </header>

    <div class="weekly-recap__items">
      <div class="weekly-recap__item">
        <strong class="weekly-recap__value">{{ formatTime(recap.seconds) }}</strong>
        <span class="weekly-recap__label">{{ comparison || $t('home.weekly.listened') }}</span>
      </div>
      <NuxtLink
        v-if="recap.topArtist"
        :to="`/artist/${encodeURIComponent(recap.topArtist.name)}`"
        class="weekly-recap__item weekly-recap__item--link">
        <strong class="weekly-recap__value">{{ recap.topArtist.name }}</strong>
        <span class="weekly-recap__label">
          {{ $t('home.weekly.topArtist', { count: recap.topArtist.plays }) }}
        </span>
      </NuxtLink>
      <NuxtLink
        v-if="recap.discovery"
        :to="`/artist/${encodeURIComponent(recap.discovery.name)}`"
        class="weekly-recap__item weekly-recap__item--link">
        <strong class="weekly-recap__value">{{ recap.discovery.name }}</strong>
        <span class="weekly-recap__label">{{ $t('home.weekly.discovery') }}</span>
      </NuxtLink>
      <button
        v-if="recap.topTrack"
        type="button"
        class="weekly-recap__item weekly-recap__item--link weekly-recap__item--track"
        :aria-label="`${$t('home.play')}: ${recap.topTrack.title}`"
        @click="playTopTrack">
        <img
          :src="resizeImageUrl(recap.topTrack.thumbnailUrl, IMAGE_SIZE.thumb)"
          alt=""
          class="weekly-recap__cover" />
        <span class="weekly-recap__text">
          <strong class="weekly-recap__value">{{ recap.topTrack.title }}</strong>
          <span class="weekly-recap__label">
            {{ $t('home.weekly.topTrack', { count: recap.topTrack.playCount }) }}
          </span>
        </span>
      </button>
    </div>
  </section>
</template>

<style scoped lang="scss">
.weekly-recap {
  padding: var(--space-4) var(--space-5) var(--space-5);
  border-radius: var(--radius-xl);
  background: var(--card-surface, var(--color-surface));

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--space-3);
  }

  &__title {
    font-size: 1.125rem;
  }

  &__close {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    margin-right: calc(var(--space-3) * -1);
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--color-text-secondary);
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover);
      color: var(--color-text-primary);
    }
  }

  &__items {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
    gap: var(--space-4) var(--space-6);
  }

  &__item {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
    padding: 0;
    border: 0;
    background: none;
    color: var(--color-text-primary);
    font: inherit;
    text-align: left;
    text-decoration: none;

    &--link {
      cursor: pointer;

      &:hover .weekly-recap__value {
        text-decoration: underline;
      }
    }

    &--track {
      flex-direction: row;
      align-items: center;
      justify-content: flex-start;
      gap: var(--space-3);
    }
  }

  &__text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  &__value,
  &__label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__value {
    font-size: 1.25rem;
    font-weight: var(--font-weight-semibold);
  }

  &__label {
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }

  &__cover {
    flex-shrink: 0;
    width: 52px;
    height: 52px;
    border-radius: var(--radius-sm);
    object-fit: cover;
  }
}
</style>
