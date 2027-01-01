<script setup lang="ts">
import type { LibraryFilter } from '../types/library.types';

import LibraryPlaylistCard from './LibraryPlaylistCard.vue';

const playlistsStore = usePlaylistsStore();
const authStore = useAuthStore();
const layoutStore = useLayoutStore();
const { isOffline } = useNetworkStatus();

const filters: LibraryFilter[] = ['all', 'own', 'shared'];
const filter = ref<LibraryFilter>('all');

const hasWrapped = computed(() => authStore.isDeveloper || isWrappedSeason());
const showsOwn = computed(() => filter.value !== 'shared');
const showsShared = computed(
  () =>
    filter.value === 'shared' ||
    (filter.value === 'all' && playlistsStore.sharedPlaylists.length > 0)
);
</script>

<template>
  <div class="library">
    <header class="library__header">
      <h1 class="library__title">{{ $t('library.title') }}</h1>
      <div class="library__actions">
        <button
          type="button"
          class="library__action"
          :aria-label="$t('playlists.importPlaylist')"
          :data-tooltip="$t('playlists.importPlaylist')"
          :disabled="isOffline"
          @click="layoutStore.isImportPlaylistOpen = true">
          <AppIcon name="ph:download-simple" />
        </button>
        <button
          type="button"
          class="library__action"
          :aria-label="$t('playlists.newPlaylist')"
          :data-tooltip="$t('playlists.newPlaylist')"
          :disabled="isOffline"
          @click="layoutStore.isCreatePlaylistOpen = true">
          <AppIcon name="ph:plus" />
        </button>
      </div>
    </header>

    <div class="library__chips" role="group" :aria-label="$t('library.filterLabel')">
      <button
        v-for="item in filters"
        :key="item"
        type="button"
        class="library__chip"
        :class="{ 'library__chip--active': filter === item }"
        :aria-pressed="filter === item"
        @click="filter = item">
        {{ $t(`library.filters.${item}`) }}
      </button>
      <NuxtLink to="/offline" class="library__chip">
        <AppIcon name="ph:arrow-circle-down" />
        {{ $t('library.offline') }}
      </NuxtLink>
      <NuxtLink to="/friends" class="library__chip">
        <AppIcon name="ph:user-sound" />
        {{ $t('friends.title') }}
      </NuxtLink>
      <NuxtLink to="/dj" class="library__chip">
        <AppIcon name="ph:vinyl-record" />
        {{ $t('dj.title') }}
      </NuxtLink>
      <NuxtLink v-if="hasWrapped" to="/stats" class="library__chip">
        <AppIcon name="ph:sparkle" />
        {{ $t('library.wrapped') }}
      </NuxtLink>
    </div>

    <ClientOnly>
      <section v-if="showsOwn">
        <h2 class="library__subtitle">{{ $t('library.playlists') }}</h2>
        <div v-if="playlistsStore.isLoading" class="library__grid">
          <AppSkeleton
            v-for="item in 6"
            :key="item"
            width="100%"
            height="170px"
            border-radius="var(--radius-md)" />
        </div>
        <div v-else-if="playlistsStore.playlists.length > 0" class="library__grid">
          <LibraryPlaylistCard
            v-for="playlist in playlistsStore.playlists"
            :key="playlist.id"
            :playlist="playlist" />
        </div>
        <p v-else class="library__empty">{{ $t('playlists.createFirst') }}</p>
      </section>

      <section v-if="showsShared">
        <h2 class="library__subtitle">{{ $t('library.shared') }}</h2>
        <div v-if="playlistsStore.sharedPlaylists.length > 0" class="library__grid">
          <LibraryPlaylistCard
            v-for="playlist in playlistsStore.sharedPlaylists"
            :key="playlist.id"
            :playlist="playlist" />
        </div>
        <p v-else class="library__empty">{{ $t('playlists.noPlaylists') }}</p>
      </section>
    </ClientOnly>
  </div>
</template>

<style scoped lang="scss">
.library {
  padding: var(--page-padding);

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--space-5);
  }

  &__title {
    font-size: var(--text-page);
    line-height: 1.1;
  }

  &__actions {
    display: flex;
  }

  &__action {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: var(--radius-lg);
    background: none;
    color: var(--color-text-primary);
    font-size: 1.5rem;
    cursor: pointer;

    &:hover:not(:disabled) {
      background: var(--color-surface-hover);
    }

    &:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  &__chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 44px;
    padding: 0 var(--space-5);
    border: 0;
    border-radius: var(--radius-control);
    background: var(--card-surface, var(--color-surface));
    color: var(--color-text-primary);
    font: inherit;
    font-weight: var(--font-weight-medium);
    text-decoration: none;
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover);
    }

    &--active,
    &--active:hover {
      background: var(--color-text-primary);
      color: var(--color-bg);
    }
  }

  &__subtitle {
    margin: var(--space-8) 0 var(--space-4);
    font-size: var(--text-section);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: var(--space-6) var(--card-gap);
  }

  &__empty {
    color: var(--color-text-secondary);
  }

  @media (max-width: 768px) {
    &__grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-5) var(--space-4);
    }
  }
}
</style>
