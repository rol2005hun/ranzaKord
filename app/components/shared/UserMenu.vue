<script setup lang="ts">
const { currentUser, logout, isAuthenticated } = useAuth();
const { isStandalone, isInstalled } = usePwaInstall();
const { primeTitlebarMeta } = useTitlebarMeta();
const authStore = useAuthStore();
const roomStore = useRoomStore();

const isOpen = ref(false);
const isTauri = ref(false);
const isDownloadOpen = ref(false);
const menuRef = ref<HTMLElement | null>(null);

const canDownload = computed(() => !isTauri.value && !isStandalone.value && !isInstalled.value);

onMounted(() => {
  isTauri.value = isTauriApp();
});

onClickOutside(menuRef, close);

function close(): void {
  isOpen.value = false;
}

function openProfile(): void {
  if (!currentUser.value) return;
  primeTitlebarMeta(`/user/${currentUser.value.sub}`, {
    title: currentUser.value.name,
    image: currentUser.value.picture || undefined,
    icon: 'ph:user-circle',
    rounded: true
  });
  close();
}

function openListenTogether(): void {
  roomStore.openEntry();
  close();
}

function openDownload(): void {
  isDownloadOpen.value = true;
  close();
}

function signOut(): void {
  logout();
  close();
}
</script>

<template>
  <div v-if="isAuthenticated && currentUser" ref="menuRef" class="user-menu" @keydown.esc="close">
    <button
      type="button"
      class="user-menu__trigger"
      :aria-label="$t('auth.profile')"
      :aria-expanded="isOpen"
      :data-tooltip="isOpen ? '' : $t('auth.profile')"
      @click="isOpen = !isOpen">
      <span class="user-menu__avatar">
        <img
          v-if="currentUser.picture"
          :src="currentUser.picture"
          alt=""
          referrerpolicy="no-referrer"
          class="user-menu__image" />
        <AppIcon v-else name="ph:user" />
      </span>
      <AppRankBadge :rank="authStore.rank" is-overlay />
    </button>

    <div v-if="isOpen" class="user-menu__panel">
      <NuxtLink
        v-if="currentUser.sub"
        :to="`/user/${currentUser.sub}`"
        class="user-menu__item"
        @click="openProfile">
        <AppIcon name="ph:user" class="user-menu__icon" />
        {{ $t('auth.profile') }}
      </NuxtLink>
      <button
        type="button"
        class="user-menu__item user-menu__item--mobile"
        @click="openListenTogether">
        <AppIcon name="ph:users-three" class="user-menu__icon" />
        {{ $t('rooms.title') }}
      </button>
      <NuxtLink to="/settings" class="user-menu__item" @click="close">
        <AppIcon name="ph:gear" class="user-menu__icon" />
        {{ $t('core.actions.settings') }}
      </NuxtLink>
      <NuxtLink
        v-if="authStore.isDeveloper"
        to="/stream-stats"
        class="user-menu__item"
        @click="close">
        <AppIcon name="ph:chart-line-up" class="user-menu__icon" />
        {{ $t('streamStats.title') }}
      </NuxtLink>
      <button v-if="canDownload" type="button" class="user-menu__item" @click="openDownload">
        <AppIcon name="ph:download-simple" class="user-menu__icon" />
        {{ $t('core.nav.downloadApp') }}
      </button>
      <button type="button" class="user-menu__item user-menu__item--danger" @click="signOut">
        <AppIcon name="ph:sign-out" class="user-menu__icon" />
        {{ $t('auth.logout') }}
      </button>
    </div>
    <AppDownloadModal v-model="isDownloadOpen" />
  </div>
</template>

<style scoped lang="scss">
.user-menu {
  position: relative;
  flex-shrink: 0;

  &__trigger {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-width: 0;
    min-height: 44px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-lg);
    background: none;
    color: var(--color-text-secondary);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    cursor: pointer;

    &:hover {
      color: var(--color-text-primary);
    }
  }

  &__avatar {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    overflow: hidden;
    border-radius: 50%;
    background: var(--color-surface-raised);
    color: var(--color-text-primary);
    font-size: 1.25rem;
  }

  &__image {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &__panel {
    position: absolute;
    top: calc(100% + var(--space-2));
    right: 0;
    z-index: var(--z-dropdown);
    display: flex;
    flex-direction: column;
    width: 230px;
    padding: var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-surface);
    box-shadow: var(--shadow-lg);
  }

  &__item {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 44px;
    padding: 0 var(--space-3);
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    color: var(--color-text-primary);
    font: inherit;
    font-size: var(--text-sm);
    text-align: left;
    text-decoration: none;
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover);
    }

    &--danger {
      color: var(--color-danger);
    }

    &--mobile {
      @media (min-width: 769px) {
        display: none;
      }
    }
  }

  &__icon {
    font-size: 1.25rem;
  }
}
</style>
