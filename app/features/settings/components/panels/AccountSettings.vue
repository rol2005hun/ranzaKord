<script setup lang="ts">
const { currentUser, isAuthenticated, logout, fetchUser } = useAuth();
const { t, locale } = useI18n({ useScope: 'global' });
const toast = useToast();
const authStore = useAuthStore();

const isPublicProfile = ref(true);
const showPlaylists = ref(true);
const shareActivity = ref(true);

watch(
  () => currentUser.value,
  (user) => {
    if (user) {
      isPublicProfile.value = user.isPublicProfile ?? true;
      showPlaylists.value = user.showPlaylists ?? true;
      shareActivity.value = user.shareActivity ?? true;
    }
  },
  { immediate: true }
);

const updatePrivacySettings = async (): Promise<void> => {
  try {
    await $fetch('/api/me/settings', {
      method: 'PATCH',
      body: {
        isPublicProfile: isPublicProfile.value,
        showPlaylists: showPlaylists.value,
        shareActivity: shareActivity.value
      }
    });
    await fetchUser();
    toast.success(t('settings.account.privacy.saveSuccess'));
  } catch {
    toast.danger(t('settings.account.privacy.saveError'));
  }
};
</script>

<template>
  <div class="account-settings">
    <div v-if="isAuthenticated && currentUser" class="account-settings__card">
      <div class="account-settings__portrait">
        <img
          v-if="currentUser.picture"
          :src="currentUser.picture"
          alt=""
          class="account-settings__avatar" />
        <div v-else class="account-settings__avatar account-settings__avatar--empty">
          <AppIcon name="ph:user" />
        </div>
        <AppRankBadge
          :rank="authStore.rank"
          is-overlay
          class="account-settings__rank"
          :data-tooltip="authStore.rank ? $t(`core.rank.${authStore.rank}`) : undefined" />
      </div>
      <div class="account-settings__info">
        <span class="account-settings__name">{{ currentUser.name }}</span>
        <span class="account-settings__email">{{ currentUser.email }}</span>
      </div>
      <NuxtLink :to="`/user/${currentUser.sub}`" class="account-settings__link">
        {{ $t('settings.account.profile') }}
      </NuxtLink>
    </div>

    <div v-else class="account-settings__card">
      <div class="account-settings__avatar account-settings__avatar--empty">
        <AppIcon name="ph:user" />
      </div>
      <p class="account-settings__info">{{ $t('settings.account.noAccount') }}</p>
      <NuxtLink to="/login" class="account-settings__link">{{ $t('core.nav.signIn') }}</NuxtLink>
    </div>

    <AppSettingsSection
      v-if="isAuthenticated && currentUser"
      :title="$t('settings.account.privacy.title')">
      <AppSettingsItem
        :title="$t('settings.account.privacy.publicProfile.title')"
        :description="$t('settings.account.privacy.publicProfile.description')">
        <AppToggle v-model="isPublicProfile" @update:model-value="updatePrivacySettings" />
      </AppSettingsItem>
      <AppSettingsItem
        :title="$t('settings.account.privacy.showPlaylists.title')"
        :description="$t('settings.account.privacy.showPlaylists.description')">
        <AppToggle v-model="showPlaylists" @update:model-value="updatePrivacySettings" />
      </AppSettingsItem>
      <AppSettingsItem
        :title="$t('settings.account.privacy.shareActivity.title')"
        :description="$t('settings.account.privacy.shareActivity.description')">
        <AppToggle v-model="shareActivity" @update:model-value="updatePrivacySettings" />
      </AppSettingsItem>
    </AppSettingsSection>

    <AppSettingsSection :title="$t('settings.account.language.title')">
      <AppSettingsItem :title="$t('settings.account.language.label')">
        <AppSelect
          v-model="locale"
          :options="[
            { label: 'English', value: 'en' },
            { label: 'Magyar', value: 'hu' }
          ]" />
      </AppSettingsItem>
    </AppSettingsSection>

    <div v-if="isAuthenticated">
      <AppButton variant="secondary" @click="logout">
        <AppIcon name="ph:sign-out" />
        {{ $t('core.nav.signOut') }}
      </AppButton>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.account-settings {
  display: flex;
  flex-direction: column;
  gap: var(--space-10);

  &__card {
    display: flex;
    align-items: center;
    gap: var(--space-4);
  }

  &__portrait {
    position: relative;
    flex-shrink: 0;
  }

  &__portrait &__rank {
    right: 0;
    bottom: 0;
    width: 28px;
    height: 28px;
    font-size: 18px;
  }

  &__avatar {
    display: block;
    flex-shrink: 0;
    width: 84px;
    height: 84px;
    border-radius: 50%;
    object-fit: cover;

    &--empty {
      display: grid;
      place-items: center;
      background: var(--color-surface-hover);
      color: var(--color-text-secondary);
      font-size: 2rem;
    }
  }

  &__info {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  &__name {
    font-size: 1.375rem;
    font-weight: var(--font-weight-semibold);
  }

  &__email {
    color: var(--color-text-secondary);
  }

  &__link {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    min-height: 44px;
    padding: 0 var(--space-5);
    border-radius: var(--radius-control);
    background: var(--color-surface-hover);
    color: var(--color-text-primary);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    text-decoration: none;

    &:hover {
      background: var(--color-surface-raised);
    }
  }

  @container page (max-width: 480px) {
    &__avatar {
      width: 64px;
      height: 64px;
    }
  }
}
</style>
