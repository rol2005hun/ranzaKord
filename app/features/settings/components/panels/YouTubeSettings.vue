<script setup lang="ts">
import type {
  YouTubeConfigKey,
  YouTubeDeviceCodeResponse,
  YouTubeStatusCardItem,
  YouTubeStatusResponse
} from '@/features/settings/types/settings.types';

const { t } = useI18n();
const toast = useToast();

const rawCookie = ref('');
const isSavingCookie = ref(false);

const statusData = ref<YouTubeStatusResponse | null>(null);
const isLoadingStatus = ref(true);
const deletingKey = ref<YouTubeConfigKey | null>(null);

const statusCards = computed<YouTubeStatusCardItem[]>(() => [
  {
    key: 'cookies',
    labelKey: 'settings.youtube.status.cookies',
    isConfigured: Boolean(statusData.value?.hasCookies)
  },
  {
    key: 'poToken',
    labelKey: 'settings.youtube.status.poToken',
    isConfigured: Boolean(statusData.value?.hasPoToken)
  },
  {
    key: 'visitorData',
    labelKey: 'settings.youtube.status.visitorData',
    isConfigured: Boolean(statusData.value?.hasVisitorData)
  },
  {
    key: 'oauth',
    labelKey: 'settings.youtube.status.oauth',
    isConfigured: Boolean(statusData.value?.hasOauth)
  }
]);

const isGeneratingCode = ref(false);
const isDisconnecting = ref(false);
const deviceCode = ref('');
const verificationUrl = ref('');
const isAuthPending = ref(false);
const isAuthSuccess = ref(false);
const authError = ref('');
const isCopied = ref(false);

let pollTimer: ReturnType<typeof setInterval> | null = null;

async function fetchStatus(): Promise<void> {
  isLoadingStatus.value = true;
  try {
    const res = await $fetch<YouTubeStatusResponse>(useApiUrl('/api/admin/youtube/status'));
    statusData.value = res;
    if (res.deviceAuth?.status === 'success' && res.hasOauth) {
      isAuthSuccess.value = true;
      isAuthPending.value = false;
      stopPolling();
    } else if (!res.hasOauth) {
      isAuthSuccess.value = false;
      if (res.deviceAuth?.status !== 'pending') {
        isAuthPending.value = false;
        stopPolling();
      }
    }
  } catch {
    void 0;
  } finally {
    isLoadingStatus.value = false;
  }
}

async function onSaveCookie(): Promise<void> {
  if (!rawCookie.value.trim()) return;
  isSavingCookie.value = true;

  try {
    await $fetch(useApiUrl('/api/admin/youtube/cookie'), {
      method: 'POST',
      body: { raw: rawCookie.value.trim() }
    });
    toast.success(t('settings.youtube.cookie.success'));
    rawCookie.value = '';
    await fetchStatus();
  } catch {
    toast.danger(t('settings.youtube.cookie.error'));
  } finally {
    isSavingCookie.value = false;
  }
}

function stopPolling(): void {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

async function onStartDeviceAuth(): Promise<void> {
  isGeneratingCode.value = true;
  authError.value = '';
  isAuthSuccess.value = false;

  try {
    const res = await $fetch<YouTubeDeviceCodeResponse>(
      useApiUrl('/api/admin/youtube/device-code'),
      {
        method: 'POST'
      }
    );

    if (res.userCode && res.verificationUrl) {
      deviceCode.value = res.userCode;
      verificationUrl.value = res.verificationUrl;
      isAuthPending.value = true;

      stopPolling();
      pollTimer = setInterval(async () => {
        await fetchStatus();
      }, 3000);
    } else if (res.error) {
      authError.value = res.error;
    }
  } catch (err) {
    authError.value = String(err);
  } finally {
    isGeneratingCode.value = false;
  }
}

async function onDisconnectOauth(): Promise<void> {
  isDisconnecting.value = true;
  try {
    await $fetch(useApiUrl('/api/admin/youtube/oauth'), {
      method: 'DELETE'
    });
    toast.success(t('settings.youtube.device.disconnected'));
    isAuthSuccess.value = false;
    isAuthPending.value = false;
    deviceCode.value = '';
    await fetchStatus();
  } catch {
    toast.danger(t('settings.youtube.device.error'));
  } finally {
    isDisconnecting.value = false;
  }
}

async function onDeleteConfig(key: YouTubeConfigKey): Promise<void> {
  if (deletingKey.value) return;
  deletingKey.value = key;
  try {
    await $fetch(useApiUrl(`/api/admin/youtube/config?key=${encodeURIComponent(key)}`), {
      method: 'DELETE'
    });
    if (key === 'oauth') {
      isAuthSuccess.value = false;
      isAuthPending.value = false;
      deviceCode.value = '';
    }
    toast.success(t('settings.youtube.status.deleted'));
    await fetchStatus();
  } catch {
    toast.danger(t('settings.youtube.status.deleteError'));
  } finally {
    deletingKey.value = null;
  }
}

async function copyCode(): Promise<void> {
  if (!deviceCode.value) return;
  try {
    await navigator.clipboard.writeText(deviceCode.value);
    isCopied.value = true;
    setTimeout(() => {
      isCopied.value = false;
    }, 2000);
  } catch {
    void 0;
  }
}

onMounted(() => {
  fetchStatus();
});

onBeforeUnmount(() => {
  stopPolling();
});
</script>

<template>
  <div class="youtube-settings">
    <AppSettingsSection :title="t('settings.youtube.status.title')">
      <template #action>
        <AppButton variant="ghost" :loading="isLoadingStatus" @click="fetchStatus">
          <AppIcon name="ph:arrows-clockwise" />
          {{ t('settings.youtube.status.refresh') }}
        </AppButton>
      </template>

      <AppSettingsItem
        v-for="card in statusCards"
        :key="card.key"
        :title="t(card.labelKey)"
        :description="t(`settings.youtube.status.hints.${card.key}`)">
        <AppSkeleton
          v-if="!statusData"
          width="96px"
          height="24px"
          border-radius="var(--radius-md)" />
        <div v-else class="youtube-settings__status">
          <span
            class="youtube-settings__state"
            :class="{ 'youtube-settings__state--missing': !card.isConfigured }">
            <AppIcon v-if="card.isConfigured" name="ph:check" />
            {{
              t(
                card.isConfigured
                  ? 'settings.youtube.status.active'
                  : 'settings.youtube.status.missing'
              )
            }}
          </span>
          <button
            v-if="card.isConfigured"
            type="button"
            class="youtube-settings__delete"
            :data-test="`delete-config-${card.key}`"
            :aria-label="t('settings.youtube.status.delete')"
            :data-tooltip="t('settings.youtube.status.delete')"
            :disabled="deletingKey !== null"
            @click="onDeleteConfig(card.key)">
            <AppSpinner v-if="deletingKey === card.key" size="sm" />
            <AppIcon v-else name="ph:trash" />
          </button>
        </div>
      </AppSettingsItem>
    </AppSettingsSection>

    <AppSettingsSection
      :title="t('settings.youtube.device.title')"
      :description="
        t(
          isAuthPending
            ? 'settings.youtube.device.instruction'
            : 'settings.youtube.device.description'
        )
      ">
      <template v-if="isAuthPending">
        <div class="youtube-settings__panel">
          <span class="youtube-settings__code">{{ deviceCode }}</span>
          <div class="youtube-settings__actions">
            <AppButton variant="secondary" @click="copyCode">
              {{ t(`settings.youtube.device.${isCopied ? 'copied' : 'copyCode'}`) }}
            </AppButton>
            <AppButton
              v-if="verificationUrl"
              :href="verificationUrl"
              target="_blank"
              rel="noopener noreferrer">
              {{ t('settings.youtube.device.openLink') }}
            </AppButton>
          </div>
        </div>
        <p class="youtube-settings__waiting" role="status">
          <AppSpinner size="sm" />
          {{ t('settings.youtube.device.waiting') }}
        </p>
      </template>

      <div v-else-if="statusData?.hasOauth || isAuthSuccess" class="youtube-settings__panel">
        <span class="youtube-settings__state">
          <AppIcon name="ph:check" />
          {{ t('settings.youtube.device.success') }}
        </span>
        <div class="youtube-settings__actions">
          <AppButton variant="secondary" :loading="isGeneratingCode" @click="onStartDeviceAuth">
            {{ t('settings.youtube.device.reconnect') }}
          </AppButton>
          <AppButton variant="danger" :loading="isDisconnecting" @click="onDisconnectOauth">
            {{ t('settings.youtube.device.disconnect') }}
          </AppButton>
        </div>
      </div>

      <AppButton v-else :loading="isGeneratingCode" @click="onStartDeviceAuth">
        {{ t('settings.youtube.device.start') }}
      </AppButton>

      <p v-if="authError" class="youtube-settings__error" role="alert">{{ authError }}</p>
    </AppSettingsSection>

    <AppSettingsSection
      :title="t('settings.youtube.cookie.title')"
      :description="t('settings.youtube.cookie.description')">
      <textarea
        v-model="rawCookie"
        class="youtube-settings__cookie"
        rows="3"
        :aria-label="t('settings.youtube.cookie.title')"
        :placeholder="t('settings.youtube.cookie.placeholder')" />
      <div class="youtube-settings__save">
        <AppButton :loading="isSavingCookie" :disabled="!rawCookie.trim()" @click="onSaveCookie">
          {{ t('settings.youtube.cookie.save') }}
        </AppButton>
      </div>
    </AppSettingsSection>
  </div>
</template>

<style scoped lang="scss">
.youtube-settings {
  display: flex;
  flex-direction: column;
  gap: var(--space-10);

  &__status,
  &__state,
  &__actions,
  &__waiting {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  &__state--missing,
  &__waiting {
    color: var(--color-text-secondary);
  }

  &__delete {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border: 0;
    border-radius: var(--radius-control);
    background: none;
    color: var(--color-text-secondary);
    font-size: 1.125rem;
    cursor: pointer;

    &:hover:not(:disabled) {
      background: var(--color-surface-hover);
      color: var(--color-text-primary);
    }

    &:disabled {
      opacity: 0.5;
      cursor: default;
    }
  }

  &__panel {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-5);
    border-radius: max(var(--radius-md), 10px);
    background: var(--card-surface, var(--color-surface));
  }

  &__actions {
    flex-wrap: wrap;
  }

  &__code {
    font-size: 2rem;
    font-weight: var(--font-weight-semibold);
    letter-spacing: 0.06em;
  }

  &__waiting,
  &__error {
    margin: var(--space-3) 0 0;
    font-size: var(--text-sm);
  }

  &__error {
    color: color-mix(in srgb, var(--color-danger) 60%, var(--color-text-primary));
  }

  &__cookie {
    display: block;
    box-sizing: border-box;
    width: 100%;
    min-height: 96px;
    padding: 14px var(--space-4);
    border: 1px solid transparent;
    border-radius: max(var(--radius-md), 10px);
    background: var(--color-surface-hover);
    color: var(--color-text-primary);
    font: inherit;
    line-height: var(--leading-normal);
    resize: vertical;

    &::placeholder {
      color: var(--color-text-secondary);
    }

    &:focus {
      border-color: var(--color-text-primary);
      outline: none;
    }
  }

  &__save {
    display: flex;
    justify-content: flex-end;
    margin-top: var(--space-3);
  }
}
</style>
