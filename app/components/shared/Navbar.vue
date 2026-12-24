<script setup lang="ts">
const { currentUser, logout, isAuthenticated } = useAuth();
const { updateInfo, showUpdateModal, installUpdate } = useAppUpdate();
const { isOffline } = useNetworkStatus();
const { isStandalone, isInstalled } = usePwaInstall();
const { primeTitlebarMeta } = useTitlebarMeta();
const layoutStore = useLayoutStore();
const router = useRouter();
const route = useRoute();

const isDropdownOpen = ref(false);
const isTauri = ref(false);
const showDownloadModal = ref(false);
const canGoBack = ref(false);
const canGoForward = ref(false);

function syncHistoryState() {
  if (!import.meta.client) return;
  const state = window.history.state as { back?: string | null; forward?: string | null } | null;
  canGoBack.value = Boolean(state?.back);
  canGoForward.value = Boolean(state?.forward);
}

function handleUpdateClick() {
  if (!isTauri.value && updateInfo.value.readyToInstall) {
    installUpdate();
    return;
  }
  showUpdateModal.value = true;
}

function goBack() {
  if (canGoBack.value) {
    router.back();
  }
}

function goForward() {
  if (canGoForward.value) {
    router.forward();
  }
}

onMounted(() => {
  isTauri.value = isTauriApp();
  syncHistoryState();
});

watch(
  () => route.fullPath,
  () => {
    window.setTimeout(syncHistoryState, 0);
  }
);

watch(
  () => updateInfo.value.available,
  (available) => {
    if (available && updateInfo.value.isMandatory) {
      showUpdateModal.value = true;
    }
  }
);

const emit = defineEmits<{
  (e: 'open-playlists'): void;
}>();

function toggleDropdown() {
  isDropdownOpen.value = !isDropdownOpen.value;
}

function closeDropdown() {
  isDropdownOpen.value = false;
}
</script>

<template>
  <header class="app-navbar">
    <div class="app-navbar__left">
      <button
        class="app-navbar__mobile-menu"
        :aria-label="$t('core.nav.menu')"
        :data-tooltip="$t('core.nav.menu')"
        data-tooltip-position="bottom"
        @click="emit('open-playlists')">
        <AppIcon name="ph:list" />
      </button>
      <div v-if="isTauri" class="app-navbar__history">
        <button
          type="button"
          class="app-navbar__history-btn"
          :disabled="!canGoBack"
          :aria-label="$t('core.actions.back')"
          :data-tooltip="$t('core.actions.back')"
          data-tooltip-position="bottom"
          @click="goBack">
          <AppIcon name="ph:caret-left-bold" />
        </button>
        <button
          type="button"
          class="app-navbar__history-btn"
          :disabled="!canGoForward"
          :aria-label="$t('core.actions.forward')"
          :data-tooltip="$t('core.actions.forward')"
          data-tooltip-position="bottom"
          @click="goForward">
          <AppIcon name="ph:caret-right-bold" />
        </button>
      </div>
      <SearchBar :disabled="isOffline" />
    </div>

    <div class="app-navbar__right">
      <button
        v-if="updateInfo.available"
        class="app-navbar__update-btn"
        :aria-label="$t('updater.updateAvailable')"
        data-tooltip-position="bottom"
        @click="handleUpdateClick">
        <AppIcon name="ph:download-simple" />
        <span class="app-navbar__update-text">{{ $t('updater.updateAvailable') }}</span>
      </button>

      <button
        v-if="!isTauri && !isStandalone && !isInstalled"
        type="button"
        class="app-navbar__download-btn"
        :aria-label="$t('core.nav.downloadApp')"
        data-tooltip-position="bottom"
        @click="showDownloadModal = true">
        <AppIcon name="ph:download-simple-bold" />
        <span class="app-navbar__download-text">{{ $t('core.nav.downloadApp') }}</span>
      </button>

      <div v-if="isAuthenticated && currentUser" class="app-navbar__user">
        <div class="app-navbar__avatar-wrapper">
          <button
            class="app-navbar__avatar"
            :aria-label="$t('auth.profile')"
            data-tooltip-position="bottom"
            @click="toggleDropdown">
            <img
              v-if="currentUser.picture"
              :src="currentUser.picture"
              :alt="currentUser.name"
              class="app-navbar__avatar-img" />
            <AppIcon v-else name="ph:user-circle-fill" />
          </button>

          <div
            v-if="currentUser.roles?.includes('ranzaKreator')"
            class="app-navbar__dev-badge"
            data-tooltip="ranzaKreator"
            data-tooltip-position="bottom">
            <AppIcon name="ph:code-bold" />
          </div>
        </div>

        <div
          v-if="isDropdownOpen"
          class="app-navbar__dropdown-overlay"
          @click="closeDropdown"></div>

        <div v-if="isDropdownOpen" class="app-navbar__dropdown">
          <NuxtLink
            v-if="currentUser?.sub"
            :to="`/user/${currentUser.sub}`"
            class="app-navbar__dropdown-item"
            @click="
              () => {
                primeTitlebarMeta(`/user/${currentUser!.sub}`, {
                  title: currentUser?.name,
                  image: currentUser?.picture || undefined,
                  icon: 'ph:user-circle',
                  rounded: true
                });
                closeDropdown();
              }
            ">
            <AppIcon name="ph:user" class="app-navbar__dropdown-icon" />
            <span class="app-navbar__dropdown-label">{{ $t('auth.profile') }}</span>
          </NuxtLink>

          <button
            class="app-navbar__dropdown-item"
            @click="
              () => {
                layoutStore.openSettings();
                closeDropdown();
              }
            ">
            <AppIcon name="ph:gear" class="app-navbar__dropdown-icon" />
            <span class="app-navbar__dropdown-label">
              {{ $t('core.actions.settings') }}
            </span>
          </button>

          <button
            v-if="!isTauri && !isStandalone && !isInstalled"
            type="button"
            class="app-navbar__dropdown-item app-navbar__dropdown-item--mobile-only"
            @click="
              () => {
                showDownloadModal = true;
                closeDropdown();
              }
            ">
            <AppIcon name="ph:download-simple-bold" class="app-navbar__dropdown-icon" />
            <span class="app-navbar__dropdown-label">{{ $t('core.nav.downloadApp') }}</span>
          </button>

          <div class="app-navbar__dropdown-divider" style="margin: var(--space-2) 0"></div>

          <button
            class="app-navbar__dropdown-item app-navbar__dropdown-item--danger"
            @click="
              () => {
                logout();
                closeDropdown();
              }
            ">
            <AppIcon name="ph:sign-out" class="app-navbar__dropdown-icon" />
            <span class="app-navbar__dropdown-label">{{ $t('auth.logout') }}</span>
          </button>
        </div>
      </div>
    </div>
  </header>
  <SettingsModal />
  <AppDownloadModal v-model="showDownloadModal" />
</template>

<style lang="scss" scoped>
.app-navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  height: 4.5rem;
  padding: 0 var(--space-6);
  background-color: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  position: sticky;
  top: 0;
  z-index: var(--z-fixed, 100);

  &__left {
    flex: 1;
    display: flex;
    align-items: center;
    max-width: 600px;
    min-width: 0;
  }

  &__history {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    margin-right: var(--space-3);
    flex-shrink: 0;
  }

  &__history-btn {
    width: 2rem;
    height: 2rem;
    border-radius: var(--radius-full);
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: var(--color-surface-hover);
    border: 1px solid var(--color-border);
    color: var(--color-text-primary);
    cursor: pointer;
    font-size: var(--text-sm);
    transition: all var(--transition-fast);

    &:hover:not(:disabled) {
      background-color: var(--color-border);
    }

    &:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
  }

  &__right {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    margin-left: auto;
  }

  &__download-btn {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-4);
    background-color: var(--color-surface-hover);
    color: var(--color-text-primary);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-full);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    cursor: pointer;
    text-decoration: none;
    transition: all var(--transition-fast);

    &:hover {
      background-color: var(--color-primary);
      color: var(--color-primary-foreground, #ffffff);
      border-color: var(--color-primary);
    }

    @media (display-mode: standalone),
      (display-mode: window-controls-overlay),
      (display-mode: minimal-ui),
      (display-mode: fullscreen) {
      display: none !important;
    }

    @media (max-width: 768px) {
      display: none;
    }
  }

  &__update-btn {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-4);
    background-color: color-mix(in srgb, var(--color-primary) 15%, transparent);
    color: var(--color-primary);
    border: 1px solid color-mix(in srgb, var(--color-primary) 30%, transparent);
    border-radius: var(--radius-full);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    cursor: pointer;
    transition: all var(--transition-fast);
    animation: pulse 2s infinite;

    &:hover {
      background-color: var(--color-primary);
      color: var(--color-primary-foreground, #ffffff);
    }

    @media (max-width: 768px) {
      padding: var(--space-2);
      gap: 0;
    }
  }

  &__update-text {
    @media (max-width: 768px) {
      display: none;
    }
  }

  &__mobile-menu {
    display: none;
    background: transparent;
    border: none;
    color: var(--color-text-primary);
    font-size: var(--text-2xl);
    cursor: pointer;
    margin-right: var(--space-3);
    padding: var(--space-1);
    outline: none;

    @media (max-width: 768px) {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }

  &__right {
    display: flex;
    align-items: center;
    gap: var(--space-4);
  }

  &__user {
    position: relative;
    display: flex;
    align-items: center;
  }

  &__avatar-wrapper {
    position: relative;
    display: flex;
    align-items: center;
  }

  &__dev-badge {
    position: absolute;
    bottom: -2px;
    right: -2px;
    background: linear-gradient(135deg, var(--color-primary), #9353d3);
    color: #ffffff;
    width: 18px;
    height: 18px;
    border-radius: var(--radius-full);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.65rem;
    border: 2px solid var(--color-surface);
    box-shadow: var(--shadow-sm);
    z-index: 2;
    pointer-events: none;
  }

  &__avatar {
    width: 36px;
    height: 36px;
    border-radius: var(--radius-full);
    overflow: hidden;
    background: var(--color-surface-hover);
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-secondary);
    font-size: var(--text-2xl);
    border: none;
    padding: 0;
    cursor: pointer;
    outline: none;
    transition:
      transform var(--transition-fast),
      box-shadow var(--transition-fast);

    &:hover {
      transform: scale(1.05);
    }

    &:focus-visible {
      box-shadow: 0 0 0 2px var(--color-ring);
    }
  }

  &__avatar-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &__dropdown-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 99;
  }

  &__dropdown {
    position: absolute;
    top: calc(100% + var(--space-2));
    right: 0;
    width: 280px;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-lg);
    z-index: 100;
    display: flex;
    flex-direction: column;
    overflow: visible;
    padding: var(--space-2) 0;
    animation: slideDown 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  }

  &__dropdown-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-3) var(--space-4);
  }

  &__dropdown-row-label {
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
  }

  &__select {
    width: 140px;
    flex-shrink: 0;

    :deep(.select) {
      padding-top: var(--space-2);
      padding-bottom: var(--space-2);
      font-size: var(--text-sm);
    }
  }

  &__dropdown-divider {
    height: 1px;
    background-color: var(--color-border);
    margin: 0;
  }

  &__dropdown-item {
    &--mobile-only {
      display: none !important;

      @media (max-width: 768px) {
        display: flex !important;
      }
    }
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    background: none;
    border: none;
    color: var(--color-text-primary);
    font-size: var(--text-sm);
    font-family: inherit;
    cursor: pointer;
    text-decoration: none;
    text-align: left;
    transition:
      background-color var(--transition-fast),
      color var(--transition-fast);

    &:hover {
      background-color: var(--color-surface-hover);
    }

    &--danger {
      color: var(--color-danger);

      &:hover {
        background-color: color-mix(in srgb, var(--color-danger) 10%, transparent);
      }
    }

    &--active {
      color: var(--color-primary);
      background-color: var(--color-primary-subtle);

      &:hover {
        background-color: var(--color-primary-subtle);
      }
    }
  }

  &__dropdown-icon {
    font-size: var(--text-lg);
    flex-shrink: 0;
  }

  &__dropdown-label {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__dropdown-check {
    font-size: 0.85rem;
    color: var(--color-primary);
    flex-shrink: 0;
  }
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--color-primary) 40%, transparent);
  }
  70% {
    box-shadow: 0 0 0 6px transparent;
  }
  100% {
    box-shadow: 0 0 0 0 transparent;
  }
}

@media (max-width: 768px) {
  .app-navbar {
    padding-top: max(var(--safe-area-top, 0px), var(--space-2));
    padding-bottom: var(--space-2);
    padding-left: var(--space-4);
    padding-right: var(--space-4);
    height: auto;
    min-height: calc(3.5rem + max(var(--safe-area-top, 0px), var(--space-2)));
  }
}
</style>
