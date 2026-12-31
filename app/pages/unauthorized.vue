<script setup lang="ts">
import DoorArt from '@/features/error/components/DoorArt.vue';
import ErrorScreen from '@/features/error/components/ErrorScreen.vue';

definePageMeta({
  layout: 'auth'
});

const { t } = useI18n({ useScope: 'global' });
useHead({ title: () => t('auth.unauthorized.title') });

const { logout, fetchUser, isAuthenticated, currentUser } = useAuth();
const isLoggingOut = ref(false);

async function signOut(): Promise<void> {
  isLoggingOut.value = true;
  await logout();
}

async function recheckAccess(): Promise<void> {
  if (isLoggingOut.value) return;
  await fetchUser();
  if (isLoggingOut.value) return;
  if (!isAuthenticated.value) {
    await navigateTo('/login');
  } else if (currentUser.value?.hasAccess) {
    await navigateTo('/');
  }
}

onMounted(() => window.addEventListener('focus', recheckAccess));
onUnmounted(() => window.removeEventListener('focus', recheckAccess));
</script>

<template>
  <ErrorScreen
    id="main-content"
    :title="$t('auth.unauthorized.title')"
    :description="$t('auth.unauthorized.message')">
    <template #actions>
      <AppButton id="logout-btn" :loading="isLoggingOut" @click="signOut">
        <AppIcon name="ph:sign-out" />
        {{ $t('core.nav.signOut') }}
      </AppButton>
      <AppButton
        class="unauthorized-page__source"
        variant="secondary"
        href="https://github.com/rol2005hun/ranzaKord"
        target="_blank"
        rel="noopener noreferrer">
        {{ $t('auth.unauthorized.github') }}
        <AppIcon name="ph:arrow-square-out" />
      </AppButton>
    </template>
    <template #art><DoorArt /></template>
  </ErrorScreen>
</template>
