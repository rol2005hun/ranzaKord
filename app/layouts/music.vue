<script setup lang="ts">
import { useSkeletonRows } from '@/composables/useSkeletonRows';
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

const ROUTES_TO_PRELOAD = [
  '/offline',
  '/search',
  '/library',
  '/dj',
  '/settings',
  '/friends',
  '/stats',
  '/stream-stats',
  '/artist/preload',
  '/album/preload',
  '/playlist/preload',
  '/user/preload'
];

const GLASS_GAP = 12;
const MIN_SPACE_FOR_PLAYER = 940;

const route = useRoute();
const { isAuthenticated } = useAuth();
const { isOffline, initNetworkListener } = useNetworkStatus();
const playlistsStore = usePlaylistsStore();
const layoutStore = useLayoutStore();
const newReleasesStore = useNewReleasesStore();

usePresence();

const { items: navItems } = useMainNav();
const { updateInfo, showUpdateModal, installUpdate } = useAppUpdate();
const { isCreatePlaylistOpen, isImportPlaylistOpen } = storeToRefs(layoutStore);

function onUpdateClick(): void {
  if (!isTauriApp() && updateInfo.value.readyToInstall) {
    installUpdate();
    return;
  }
  showUpdateModal.value = true;
}

watch(
  () => updateInfo.value.available,
  (available) => {
    if (available && updateInfo.value.isMandatory) showUpdateModal.value = true;
  }
);

watch(
  isOffline,
  (offline) => {
    if (offline && route.path !== '/offline' && !route.path.startsWith('/offline/')) {
      navigateTo('/offline');
    }
  },
  { immediate: true }
);

useAsyncData(
  'user-playlists',
  async () => {
    if (isAuthenticated.value) {
      await playlistsStore.fetchAll();
    }
    return true;
  },
  {
    lazy: true
  }
);

async function onPlaylistCreated(id: string): Promise<void> {
  isCreatePlaylistOpen.value = false;
  if (route.path === `/playlist/${id}`) {
    await refreshNuxtData(`playlist-${id}`);
  } else {
    await navigateTo(`/playlist/${id}`);
  }
}

async function onPlaylistImported(id: string): Promise<void> {
  isImportPlaylistOpen.value = false;
  if (route.path === `/playlist/${id}`) {
    await refreshNuxtData(`playlist-${id}`);
  } else {
    await navigateTo(`/playlist/${id}`);
  }
}
async function preloadRoutes(): Promise<void> {
  for (const path of ROUTES_TO_PRELOAD) {
    await new Promise((resolve) => requestIdleCallback(resolve));
    await preloadRouteComponents(path).catch(() => {});
  }
}

const isHydrated = ref(false);
onMounted(() => {
  isHydrated.value = true;
  initNetworkListener();
  onNuxtReady(preloadRoutes);
  onNuxtReady(() => void newReleasesStore.load());
});

const { sidebarWidth, rightSidebarWidth, isRightSidebarOpen } = storeToRefs(layoutStore);
const themeStore = useThemeStore();
const isGlass = computed(() => themeStore.layoutId === 'glass');
const isDjPage = computed(() => route.path === '/dj');
const { width: windowWidth } = useWindowSize();
const panelWidth = computed(() =>
  isRightSidebarOpen.value && !isDjPage.value ? rightSidebarWidth.value : 0
);
const isPlayerBetween = computed(
  () =>
    isGlass.value &&
    isHydrated.value &&
    windowWidth.value - sidebarWidth.value - panelWidth.value >= MIN_SPACE_FOR_PLAYER
);
const glassStyle = computed(() =>
  isPlayerBetween.value
    ? {
        '--glass-player-left': `${sidebarWidth.value + GLASS_GAP * 2}px`,
        '--glass-player-right': `${panelWidth.value + GLASS_GAP * (panelWidth.value ? 2 : 1)}px`
      }
    : undefined
);

const mainRef = ref<HTMLElement | null>(null);
let shownPath = route.path;
const stopPageHook = useNuxtApp().hook('page:finish', () => {
  const { path } = useRouter().currentRoute.value;
  if (path === shownPath) return;
  shownPath = path;
  if (mainRef.value) mainRef.value.scrollTop = 0;
});
onBeforeUnmount(stopPageHook);

const skeletonRef = ref<HTMLElement | null>(null);
const skeletonRows = useSkeletonRows(skeletonRef, 5);
</script>

<template>
  <div
    class="music-layout"
    :class="{
      'music-layout--player-between': isPlayerBetween,
      'music-layout--dj': isDjPage
    }"
    :style="glassStyle">
    <GlassBackdrop v-if="isGlass" />
    <AppSidebar>
      <template #default="{ isExpanded }">
        <div class="music-layout__main-nav">
          <AppSidebarItem
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            :icon="item.icon"
            :label="$t(item.label)"
            :is-new="item.isNew"
            :disabled="isOffline" />
          <AppSidebarItem
            v-if="isOffline"
            to="/offline"
            icon="ph:wifi-slash"
            :label="$t('offline.navLabel')" />
        </div>

        <div
          v-if="isAuthenticated"
          class="music-layout__library"
          :class="{ 'music-layout__library--disabled': isOffline }">
          <div
            class="music-layout__library-header"
            :class="{ 'music-layout__library-header--expanded': isExpanded }">
            <div class="music-layout__library-title-wrapper" :title="$t('playlists.title')">
              <span class="music-layout__library-title app-sidebar__text">
                {{ $t('playlists.title') }}
              </span>
            </div>
            <div
              class="music-layout__library-actions"
              :class="{ 'music-layout__library-actions--expanded': isExpanded }">
              <button
                class="music-layout__library-add"
                :aria-label="$t('playlists.importPlaylist')"
                :data-tooltip="$t('playlists.importPlaylist')"
                :data-tooltip-position="isExpanded ? 'top' : 'right'"
                @click="isImportPlaylistOpen = true">
                <AppIcon name="ph:download-simple" />
              </button>
              <button
                class="music-layout__library-add"
                :aria-label="$t('playlists.newPlaylist')"
                :data-tooltip="$t('playlists.newPlaylist')"
                :data-tooltip-position="isExpanded ? 'top' : 'right'"
                @click="isCreatePlaylistOpen = true">
                <AppIcon name="ph:plus" />
              </button>
            </div>
          </div>

          <div
            v-if="!isHydrated || playlistsStore.isLoading"
            ref="skeletonRef"
            class="music-layout__library-skeletons">
            <div
              v-for="i in skeletonRows"
              :key="`skeleton-${i}`"
              class="app-sidebar-item music-layout__playlist-item music-layout__playlist-skeleton">
              <div class="music-layout__playlist-cover skeleton-box"></div>
              <div class="music-layout__playlist-info app-sidebar__text">
                <div class="skeleton-line skeleton-line--name"></div>
                <div class="skeleton-line skeleton-line--count"></div>
              </div>
            </div>
          </div>

          <template v-else>
            <div
              v-if="
                playlistsStore.playlists.length === 0 && playlistsStore.sharedPlaylists.length === 0
              "
              class="music-layout__library-empty app-sidebar__text">
              <div class="music-layout__library-empty-content">
                <AppIcon
                  name="ph:music-notes-plus-duotone"
                  class="music-layout__library-empty-icon" />
                <p class="music-layout__library-empty-title">{{ $t('playlists.noPlaylists') }}</p>
                <p class="music-layout__library-empty-desc">{{ $t('playlists.createFirst') }}</p>
                <button
                  class="music-layout__library-empty-btn"
                  @click="isCreatePlaylistOpen = true">
                  {{ $t('playlists.newPlaylist') }}
                </button>
              </div>
            </div>

            <template v-if="playlistsStore.playlists.length > 0">
              <NuxtLink
                v-for="playlist in playlistsStore.playlists"
                :key="playlist.id"
                :to="`/playlist/${playlist.id}`"
                :data-tooltip="!isExpanded ? playlist.name : ''"
                data-tooltip-position="right"
                class="app-sidebar-item music-layout__playlist-item"
                :class="{
                  'app-sidebar-item--active': route.path === `/playlist/${playlist.id}`
                }">
                <div class="music-layout__playlist-cover">
                  <img
                    v-if="playlist.imageUrl"
                    v-skeleton
                    :src="resizeImageUrl(playlist.imageUrl, IMAGE_SIZE.thumb)"
                    :alt="playlist.name" />
                  <AppIcon v-else name="ph:music-notes-fill" />
                </div>
                <div class="music-layout__playlist-info app-sidebar__text">
                  <span class="music-layout__playlist-name">{{ playlist.name }}</span>
                  <span class="music-layout__playlist-count">
                    {{ $t('playlists.trackCount', { count: playlist.trackCount }) }}
                  </span>
                </div>
              </NuxtLink>
            </template>

            <div
              v-if="
                isExpanded &&
                playlistsStore.playlists.length === 0 &&
                playlistsStore.sharedPlaylists.length > 0
              "
              class="music-layout__mini-empty"
              :title="$t('playlists.noPlaylists')">
              <div class="music-layout__mini-empty-content app-sidebar__text">
                <span class="music-layout__mini-empty-text">{{ $t('playlists.noPlaylists') }}</span>
                <button class="music-layout__mini-empty-btn" @click="isCreatePlaylistOpen = true">
                  {{ $t('playlists.newPlaylist') }}
                </button>
              </div>
            </div>
            <template v-if="playlistsStore.sharedPlaylists.length > 0">
              <div
                v-if="isExpanded"
                class="music-layout__library-header music-layout__library-header--expanded"
                :style="{ marginTop: '0.5rem', marginBottom: '0.25rem' }">
                <div class="music-layout__library-title-wrapper" style="display: flex">
                  <span class="music-layout__library-title app-sidebar__text">
                    {{ $t('playlists.sharedPlaylists') }}
                  </span>
                </div>
              </div>
              <div v-else class="app-sidebar__divider" :style="{ marginTop: '1rem' }"></div>
              <NuxtLink
                v-for="playlist in playlistsStore.sharedPlaylists"
                :key="playlist.id"
                :to="`/playlist/${playlist.id}`"
                :data-tooltip="!isExpanded ? playlist.name : ''"
                data-tooltip-position="right"
                class="app-sidebar-item music-layout__playlist-item"
                :class="{
                  'app-sidebar-item--active': route.path === `/playlist/${playlist.id}`
                }">
                <div class="music-layout__playlist-cover">
                  <img
                    v-if="playlist.imageUrl"
                    v-skeleton
                    :src="resizeImageUrl(playlist.imageUrl, IMAGE_SIZE.thumb)"
                    :alt="playlist.name" />
                  <AppIcon v-else name="ph:users-fill" />
                </div>
                <div class="music-layout__playlist-info app-sidebar__text">
                  <span class="music-layout__playlist-name">{{ playlist.name }}</span>
                  <span class="music-layout__playlist-count">
                    {{ $t('playlists.trackCount', { count: playlist.trackCount }) }}
                  </span>
                </div>
              </NuxtLink>
            </template>
          </template>
        </div>
      </template>

      <template #footer>
        <AppSidebarItem
          v-if="updateInfo.available"
          icon="ph:download-simple"
          :label="$t('updater.updateAvailable')"
          @click="onUpdateClick" />
      </template>
    </AppSidebar>

    <div class="music-layout__content">
      <header class="music-layout__topbar">
        <SearchBar class="music-layout__search" :disabled="isOffline" />
        <AppUserMenu />
      </header>
      <div v-if="isOffline" class="music-layout__offline-notice" role="status">
        <AppIcon name="ph:wifi-slash-bold" class="music-layout__offline-icon" />
        <span>{{ $t('core.offline.banner') }}</span>
      </div>
      <main
        id="main-content"
        ref="mainRef"
        class="music-layout__main"
        :aria-label="$t('core.mainContent')">
        <slot />
      </main>
    </div>

    <Transition name="right-sidebar">
      <PlayerRightSidebar v-if="layoutStore.isRightSidebarOpen && !isDjPage" />
    </Transition>

    <PlayerBar />
    <AppMobileTabs />

    <PlaylistModal
      :open="isCreatePlaylistOpen"
      @close="isCreatePlaylistOpen = false"
      @created="onPlaylistCreated" />

    <ImportPlaylistModal
      :open="isImportPlaylistOpen"
      @close="isImportPlaylistOpen = false"
      @imported="onPlaylistImported" />

    <ClientOnly>
      <RoomDialogs />
    </ClientOnly>
  </div>
</template>

<style lang="scss" scoped>
.music-layout {
  display: flex;
  height: calc(100dvh - var(--titlebar-height, 0px));
  margin-top: var(--titlebar-height, 0px);
  width: 100%;
  background: var(--color-bg);
  overflow: hidden;
  position: relative;
  box-sizing: border-box;
  padding-bottom: calc(var(--player-height) + var(--tabs-height) + var(--safe-area-bottom));

  &--dj {
    --player-height: 0px;

    :deep(.player-bar) {
      display: none;
    }

    @media (max-height: 480px) and (orientation: landscape) and (pointer: coarse) {
      --tabs-height: 0px;

      .music-layout__topbar,
      .music-layout__main:not(:has(.music-page))::before,
      :deep(.app-sidebar),
      :deep(.mobile-tabs) {
        display: none;
      }
    }
  }

  &__content {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
    position: relative;
    box-sizing: border-box;
    height: 100%;
  }

  &__offline-notice {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    align-self: center;
    gap: var(--space-2);
    box-sizing: border-box;
    max-width: calc(100% - var(--page-gutter) * 2);
    margin: var(--space-3) var(--page-gutter);
    padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-control);
    background: var(--card-surface, var(--color-surface-raised));
    color: var(--color-text-primary);
    font-size: var(--text-sm);
    line-height: 1.35;
  }

  &__offline-icon {
    flex-shrink: 0;
    color: var(--color-warning);
    font-size: 1.125rem;
  }

  &__main {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    position: relative;
    container: page / inline-size;

    &:not(:has(.music-page))::before {
      content: '';
      display: block;
      height: var(--space-4);
    }
  }

  &__main-nav {
    display: flex;
    flex-direction: column;
  }

  &__topbar {
    position: relative;
    z-index: var(--z-sidebar);
    display: grid;
    flex-shrink: 0;
    grid-template-columns: minmax(0, 1fr) minmax(0, 35rem) minmax(calc(44px + var(--space-3)), 1fr);
    align-items: center;
    box-sizing: border-box;
    height: calc(var(--topbar-height) + var(--safe-area-top));
    padding: var(--safe-area-top) var(--page-gutter) 0;
    border-bottom: 1px solid var(--color-border);

    > :last-child {
      grid-column: 3;
      justify-self: end;
    }

    @media (max-width: 768px) {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: var(--space-4);

      > :last-child {
        grid-column: 2;
      }
    }
  }

  &__search {
    grid-column: 2;
    width: 100%;
    min-width: 0;

    @media (max-width: 768px) {
      grid-column: 1;
    }
  }

  &__library {
    margin-top: var(--space-1);
    padding: var(--space-2) 0;

    &::before {
      content: '';
      display: block;
      height: 1px;
      margin: 0 var(--space-6) var(--space-2);
      background: var(--color-border);
    }

    &--disabled {
      opacity: 0.38;
      pointer-events: none;
      cursor: not-allowed;
    }
  }

  &__library-header {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    margin-bottom: var(--space-1);
    padding: var(--space-1) 0;
    opacity: 1;
    overflow: hidden;
    gap: var(--space-1);

    &--expanded {
      flex-direction: row;
      justify-content: space-between;
      margin-bottom: var(--space-2);
      padding: var(--space-2) var(--space-3);

      .music-layout__library-title-wrapper {
        display: flex;
      }

      .music-layout__library-title {
        margin-left: var(--space-3);
      }
    }
  }

  &__library-title-wrapper {
    display: none;
    align-items: center;
    color: var(--color-text-secondary);
  }

  &__library-title {
    font-size: var(--text-xs);
    font-weight: var(--font-weight-medium);
    color: inherit;
  }

  &__library-actions {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    flex-shrink: 0;

    &--expanded {
      flex-direction: row;
      gap: var(--space-1);
    }
  }

  &__library-add {
    background: none;
    border: none;
    color: var(--color-text-secondary);
    cursor: pointer;
    font-size: var(--text-lg);
    display: flex;
    align-items: center;
    padding: var(--space-1);
    border-radius: var(--radius-sm);
    transition: color var(--transition-fast);
    flex-shrink: 0;

    &:hover {
      color: var(--color-text-primary);
    }
  }

  &__library-skeletons {
    display: flex;
    flex-direction: column;
  }

  &__playlist-skeleton {
    cursor: default;

    .skeleton-box {
      background: var(--color-surface-raised);
      animation: pulse 1.5s infinite ease-in-out;
    }

    .skeleton-line {
      background: var(--color-surface-raised);
      height: 10px;
      border-radius: var(--radius-sm);
      animation: pulse 1.5s infinite ease-in-out;

      &--name {
        width: 100px;
        margin-bottom: 4px;
        height: 12px;
      }

      &--count {
        width: 60px;
      }
    }
  }

  @keyframes pulse {
    0% {
      opacity: 0.5;
    }
    50% {
      opacity: 0.8;
    }
    100% {
      opacity: 0.5;
    }
  }

  &__library-empty {
    padding: var(--space-2) 1.3rem;
  }

  &__library-empty-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    padding: var(--space-4) var(--space-2);
    background: color-mix(in srgb, var(--color-surface-hover) 50%, transparent);
    border: 1px dashed var(--color-border-hover);
    border-radius: var(--radius-md);
    text-align: center;
    width: 100%;
    box-sizing: border-box;
    white-space: normal;
  }

  &__library-empty-icon {
    font-size: 2rem;
    color: var(--color-text-secondary);
    opacity: 0.7;
    margin-bottom: -4px;
  }

  &__library-empty-title {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    color: var(--color-text-primary);
    margin: 0;
  }

  &__library-empty-desc {
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
    margin: 0;
  }

  &__library-empty-btn {
    margin-top: var(--space-1);
    padding: var(--space-1) var(--space-3);
    border-radius: var(--radius-full);
    background: var(--color-text-primary);
    color: var(--color-bg);
    border: none;
    font-size: var(--text-xs);
    font-weight: var(--font-weight-semibold);
    cursor: pointer;
    transition: all var(--transition-fast);

    &:hover {
      transform: scale(1.05);
      background: var(--color-text-secondary);
    }
  }

  &__mini-empty {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: var(--space-2) var(--space-3);
    margin: 0;
    color: var(--color-text-muted);
    transition: all var(--transition-fast);

    &--collapsed {
      align-items: center;
      padding: var(--space-2);
    }
  }

  &__mini-empty-icon {
    font-size: 1.25rem;
    opacity: 0.5;
  }

  &__mini-empty-content {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-top: 4px;
    padding-left: 6px;
  }

  &__mini-empty-text {
    font-size: var(--text-xs);
  }

  &__mini-empty-btn {
    background: transparent;
    border: none;
    color: var(--color-text-primary);
    padding: 0;
    font-size: var(--text-xs);
    font-weight: var(--font-weight-bold);
    cursor: pointer;
    text-decoration: underline;
    text-decoration-color: transparent;
    transition: text-decoration-color var(--transition-fast);

    &:hover {
      text-decoration-color: var(--color-text-primary);
    }
  }

  &__playlist-item {
    padding-left: 6px;
  }

  &__playlist-cover {
    width: 36px;
    height: 36px;
    border-radius: var(--radius-sm);
    background: var(--color-surface-hover);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    flex-shrink: 0;
    color: var(--color-text-secondary);
    font-size: var(--text-lg);

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__playlist-info {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 2px;
  }

  :deep(.app-sidebar--expanded) &__playlist-info {
    margin-left: 0.5rem;
  }

  &__playlist-name {
    font-size: var(--text-sm);
    color: var(--color-text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__playlist-count {
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
  }

  @media (max-width: 768px) {
    flex-direction: column;

    &__library {
      display: none;
    }
  }
}

.right-sidebar-enter-active,
.right-sidebar-leave-active {
  transition: transform 0.24s cubic-bezier(0.2, 0, 0, 1);
  will-change: transform;
}

.right-sidebar-leave-active {
  position: absolute;
  top: 0;
  right: 0;
  bottom: var(--player-height);
  z-index: 1;
  height: auto;
}

.right-sidebar-enter-from,
.right-sidebar-leave-to {
  transform: translateX(100%);
}

@media (prefers-reduced-motion: reduce) {
  .right-sidebar-enter-active,
  .right-sidebar-leave-active {
    transition: none;
  }
}
</style>
