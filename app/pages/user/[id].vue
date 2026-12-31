<script setup lang="ts">
import { getAuthHeaders } from '@/utils/auth';

import type { ConnectionType, UserProfileResponse } from '@/features/profile/types/profile.types';

import LibraryPlaylistCard from '@/features/library/components/LibraryPlaylistCard.vue';
import ConnectionsModal from '@/features/profile/components/ConnectionsModal.vue';
import ProfileConnections from '@/features/profile/components/ProfileConnections.vue';
import ProfileYear from '@/features/profile/components/ProfileYear.vue';

definePageMeta({
  layout: 'music'
});

const route = useRoute();
const userId = computed(() => (route.params.id as string) || '');
const authStore = useAuthStore();
const toast = useToast();
const { t } = useI18n();

const { data, status, error, refresh } = useLazyFetch<UserProfileResponse>(
  () => useApiUrl(`/api/user/profile?id=${encodeURIComponent(userId.value)}`),
  {
    key: () => `user-profile-${userId.value}`,
    server: false,
    headers: () => getAuthHeaders(),
    immediate: Boolean(userId.value)
  }
);

const profile = computed(() => data.value?.profile);
const playlists = computed(() => data.value?.playlists || []);
const isSelf = computed(() => authStore.currentUser?.sub === userId.value);

const friendsStore = useFriendsStore();
const { watchFriends } = useFriends();
const friend = computed(() => friendsStore.getFriend(userId.value));

watchFriends();

const themeStore = useThemeStore();
const heroImage = computed(() =>
  themeStore.layoutId === 'cover' && themeStore.accentId === 'neutral'
    ? profile.value?.picture || undefined
    : undefined
);
const heroColor = useImageColor(heroImage);
const heroStyle = computed(() =>
  heroColor.value
    ? {
        '--hero-background': heroColor.value,
        '--hero-foreground': '#ffffff',
        '--hero-muted': '#ffffff',
        '--hero-button': '#ffffff',
        '--hero-button-foreground': heroColor.value
      }
    : undefined
);

const { setTitlebarMeta, getPrimedTitlebarMeta } = useTitlebarMeta();
const primedUserMeta = computed(() => getPrimedTitlebarMeta(route.path));

watchEffect(() => {
  const fallbackImage = isSelf.value ? authStore.currentUser?.picture : undefined;
  setTitlebarMeta({
    image: profile.value?.picture || primedUserMeta.value?.image || fallbackImage || undefined,
    icon: 'ph:user-circle',
    rounded: true
  });
});

useHead(() => ({
  title:
    profile.value?.name ||
    primedUserMeta.value?.title ||
    (isSelf.value ? authStore.currentUser?.name : undefined) ||
    t('profile.badge')
}));

const connectionType = computed<ConnectionType>(() => (isSelf.value ? 'following' : 'followers'));
const connectionCount = computed(() =>
  isSelf.value ? profile.value?.followingCount || 0 : profile.value?.followersCount || 0
);

const isFollowLoading = ref(false);

const toggleFollow = async () => {
  if (!data.value?.profile || isSelf.value || isFollowLoading.value || !userId.value) return;
  const action = data.value.profile.isFollowing ? 'unfollow' : 'follow';

  isFollowLoading.value = true;
  try {
    await $fetch(useApiUrl('/api/user/follow'), {
      method: 'POST',
      headers: getAuthHeaders(),
      body: { action, targetSub: userId.value }
    });
    data.value.profile.isFollowing = !data.value.profile.isFollowing;
    if (data.value.profile.isFollowing) {
      data.value.profile.followersCount++;
    } else {
      data.value.profile.followersCount--;
    }
  } catch {
    toast.danger(t('profile.followError'));
  } finally {
    isFollowLoading.value = false;
  }
};

function updateFollowingCount(isFollowed: boolean): void {
  if (!isSelf.value || !data.value?.profile) return;
  data.value.profile.followingCount += isFollowed ? 1 : -1;
}

const isConnectionsModalOpen = ref(false);
const connectionsModalType = ref<ConnectionType>('followers');

const openConnections = (type: ConnectionType): void => {
  const count =
    type === 'followers' ? profile.value?.followersCount : profile.value?.followingCount;

  if (!count) return;

  connectionsModalType.value = type;
  isConnectionsModalOpen.value = true;
};
</script>

<template>
  <div class="user-page" :style="heroStyle">
    <AppMusicPage
      :is-loading="status === 'pending'"
      :is-error="!!error || (status === 'success' && !profile)"
      :error-text="$t('profile.errorNotFound')"
      :title="profile?.name"
      :badge="$t('profile.badge')"
      :image-url="profile?.picture"
      :rounded-image="true"
      :show-play-button="false">
      <template #fallback-icon>
        <AppIcon name="ph:user-fill" />
      </template>

      <template #skeleton-actions>
        <AppSkeleton width="150px" height="46px" border-radius="var(--radius-control)" />
        <AppSkeleton width="44px" height="44px" border-radius="var(--radius-lg)" />
      </template>

      <template #skeleton-tracks>
        <div class="user-page__content">
          <div class="user-page__grid">
            <AppSkeleton
              v-for="item in 6"
              :key="item"
              width="100%"
              height="170px"
              border-radius="var(--radius-md)" />
          </div>
        </div>
      </template>

      <template #cover-badge>
        <AppRankBadge
          :rank="profile?.rank"
          is-overlay
          class="user-page__rank"
          :data-tooltip="profile?.rank ? $t(`core.rank.${profile.rank}`) : undefined" />
      </template>

      <template #meta>
        <button
          type="button"
          class="user-page__stat"
          :disabled="!profile?.followersCount"
          @click="openConnections('followers')">
          <strong class="user-page__stat-value">{{ profile?.followersCount || 0 }}</strong>
          {{ $t('profile.followersLabel', profile?.followersCount || 0) }}
        </button>
        <button
          type="button"
          class="user-page__stat"
          :disabled="!profile?.followingCount"
          @click="openConnections('following')">
          <strong class="user-page__stat-value">{{ profile?.followingCount || 0 }}</strong>
          {{ $t('profile.followingLabel') }}
        </button>
        <span class="user-page__stat">
          <strong class="user-page__stat-value">{{ playlists.length }}</strong>
          {{ $t('profile.playlistsLabel', playlists.length) }}
        </span>
      </template>

      <template #actions>
        <button
          v-if="!isSelf && profile"
          type="button"
          class="user-page__main-btn"
          :class="{ 'user-page__main-btn--following': profile.isFollowing }"
          :aria-pressed="profile.isFollowing"
          :disabled="isFollowLoading"
          @click="toggleFollow">
          <AppSpinner v-if="isFollowLoading" size="sm" />
          <AppIcon v-else :name="profile.isFollowing ? 'ph:check' : 'ph:user-plus'" />
          {{ $t(profile.isFollowing ? 'profile.following' : 'profile.follow') }}
        </button>
        <NuxtLink v-if="isSelf" to="/settings?tab=account" class="user-page__main-btn">
          <AppIcon name="ph:gear" />
          {{ $t('profile.settings') }}
        </NuxtLink>
        <button
          type="button"
          class="user-page__action-btn"
          :aria-label="$t('profile.refresh')"
          :data-tooltip="$t('profile.refresh')"
          @click="refresh()">
          <AppIcon name="ph:arrows-clockwise" />
        </button>
      </template>

      <template #tracks>
        <div class="user-page__content">
          <ProfileYear v-if="isSelf" />
          <FriendActivityCard v-if="friend" :friend="friend" class="user-page__activity" />
          <h2 class="user-page__section-title">{{ $t('profile.playlistsTitle') }}</h2>
          <p v-if="playlists.length === 0" class="user-page__empty">
            {{ $t(isSelf ? 'profile.noOwnPlaylists' : 'profile.noPlaylists') }}
          </p>
          <div v-else class="user-page__grid">
            <LibraryPlaylistCard
              v-for="playlist in playlists"
              :key="playlist.id"
              :playlist="playlist" />
          </div>
          <ProfileConnections
            :user-id="userId"
            :type="connectionType"
            :count="connectionCount"
            @show-all="openConnections(connectionType)" />
        </div>
      </template>
    </AppMusicPage>

    <ConnectionsModal
      v-model="isConnectionsModalOpen"
      :user-id="userId"
      :type="connectionsModalType"
      @follow-changed="updateFollowingCount" />
  </div>
</template>

<style scoped lang="scss">
:global([data-layout='cover'] .user-page) {
  --cover-size: 9.5rem;
  --text-display: clamp(2.125rem, 3.4vw, 3.25rem);
  --hero-padding: var(--space-6);
}

.user-page {
  height: 100%;

  .user-page__rank {
    right: 3%;
    bottom: 3%;
    width: 1.4em;
    height: 1.4em;
    font-size: 2rem;
    box-shadow: none;
  }

  &__stat {
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    margin-right: var(--space-4);

    &:is(button):not(:disabled) {
      cursor: pointer;

      &:hover {
        text-decoration: underline;
      }
    }
  }

  &__stat-value {
    margin-right: var(--space-1);
    color: var(--hero-foreground);
    font-size: var(--text-lg);
    font-weight: var(--font-weight-semibold);
  }

  &__main-btn {
    --spinner-color: currentColor;

    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    box-sizing: border-box;
    height: 46px;
    padding: 0 var(--space-6);
    border: 1px solid transparent;
    border-radius: var(--radius-control);
    background: var(--hero-button);
    color: var(--hero-button-foreground);
    font: inherit;
    font-weight: var(--font-weight-semibold);
    text-decoration: none;
    cursor: pointer;

    &:hover:not(:disabled) {
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--hero-foreground) 30%, transparent);
    }

    &--following {
      border-color: currentColor;
      background: transparent;
      color: var(--hero-foreground);
    }
  }

  &__action-btn {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: var(--radius-lg);
    background: transparent;
    color: var(--color-text-primary);
    font-size: 1.5rem;
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover);
    }
  }

  &__content {
    padding: 0 var(--page-gutter) var(--space-8);
  }

  &__activity {
    max-width: 420px;
    margin-bottom: var(--space-8);
  }

  &__section-title {
    margin-bottom: var(--space-4);
    font-size: var(--text-section);
  }

  &__empty {
    color: var(--color-text-secondary);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: var(--space-6) var(--card-gap);
  }
}

@container page (max-width: 480px) {
  .user-page {
    :deep(.music-page__header-content) {
      grid-template-areas:
        'cover'
        'info'
        'actions';
      grid-template-columns: minmax(0, 1fr);
      justify-items: center;
      text-align: center;
    }

    :deep(.music-page__cover) {
      width: 148px;
      height: 148px;
    }

    :deep(.music-page__title) {
      font-size: 2.25rem;
    }

    .user-page__rank {
      font-size: 1.5rem;
    }

    :deep(.music-page__meta),
    :deep(.music-page__actions) {
      justify-content: center;
    }

    :deep(.music-page__info > .skeleton-line) {
      margin-inline: auto;
    }

    &__stat {
      margin: 0 var(--space-2);
    }

    &__grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-5) var(--space-4);
    }
  }
}
</style>
