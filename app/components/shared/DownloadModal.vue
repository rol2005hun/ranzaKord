<script setup lang="ts">
import { detectPlatform } from '@/composables/useAppOffer';

import type { AppPlatform } from '@/types';

interface Props {
  modelValue: boolean;
  isOffer?: boolean;
}

withDefaults(defineProps<Props>(), { isOffer: false });

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

const RELEASES_URL = 'https://github.com/rol2005hun/ranzaKord/releases/latest';
const PLATFORM_NAMES: Partial<Record<AppPlatform, string>> = {
  windows: 'Windows',
  mac: 'macOS',
  linux: 'Linux',
  android: 'Android'
};

const { isInstalled, promptInstall } = usePwaInstall();

const platform = ref<AppPlatform>('other');
const isInstalling = ref(false);
const isHelpVisible = ref(false);

const platformName = computed(() => PLATFORM_NAMES[platform.value]);

function close(): void {
  emit('update:modelValue', false);
}

async function installFromBrowser(): Promise<void> {
  if (isInstalling.value) return;
  isInstalling.value = true;
  try {
    const result = await promptInstall();
    if (result === 'accepted') close();
    isHelpVisible.value = result === 'unsupported';
  } finally {
    isInstalling.value = false;
  }
}

onMounted(() => {
  platform.value = detectPlatform(navigator.userAgent);
});
</script>

<template>
  <AppModal
    :model-value="modelValue"
    :title="$t(isOffer ? 'core.downloadModal.offerTitle' : 'core.downloadModal.title')"
    @update:model-value="emit('update:modelValue', $event)">
    <div class="download-modal">
      <p class="download-modal__intro">
        {{ $t(isOffer ? 'core.downloadModal.offerIntro' : 'core.downloadModal.subtitle') }}
      </p>

      <section v-if="platform !== 'ios'" class="download-card download-card--native">
        <h3 class="download-card__title">{{ $t('core.downloadModal.nativeTitle') }}</h3>
        <p class="download-card__text">
          {{
            $t(
              platform === 'android'
                ? 'core.downloadModal.nativeDescMobile'
                : 'core.downloadModal.nativeDesc'
            )
          }}
        </p>
        <a
          :href="RELEASES_URL"
          target="_blank"
          rel="noopener noreferrer"
          class="download-card__btn download-card__btn--primary"
          @click="close">
          <AppIcon name="ph:download-simple" />
          {{
            platformName
              ? $t('core.downloadModal.nativeDownloadFor', { platform: platformName })
              : $t('core.downloadModal.nativeDownloadBtn')
          }}
        </a>
      </section>

      <section class="download-card download-card--pwa">
        <h3 class="download-card__title">{{ $t('core.downloadModal.webTitle') }}</h3>
        <p class="download-card__text">{{ $t('core.downloadModal.webDesc') }}</p>
        <p v-if="platform === 'ios' || isHelpVisible" class="download-card__help" role="status">
          {{
            $t(
              platform === 'ios'
                ? 'core.downloadModal.webIosHint'
                : platform === 'android'
                  ? 'core.downloadModal.webAndroidHint'
                  : 'core.downloadModal.webDesktopHint'
            )
          }}
        </p>
        <button
          v-else
          type="button"
          class="download-card__btn"
          :disabled="isInstalled || isInstalling"
          @click="installFromBrowser">
          <AppSpinner v-if="isInstalling" size="sm" />
          {{
            $t(
              isInstalled
                ? 'core.downloadModal.webInstalledBtn'
                : 'core.downloadModal.webInstallBtn'
            )
          }}
        </button>
      </section>
    </div>

    <template v-if="isOffer" #footer>
      <button type="button" class="download-modal__stay" @click="close">
        {{ $t('core.downloadModal.stay') }}
      </button>
    </template>
  </AppModal>
</template>

<style scoped lang="scss">
.download-modal {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);

  &__intro {
    margin: 0 0 var(--space-2);
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
    line-height: 1.5;
  }

  &__stay {
    height: 44px;
    padding: 0 var(--space-5);
    border: 0;
    border-radius: var(--radius-control);
    background: none;
    color: var(--color-text-primary);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    cursor: pointer;

    &:hover {
      background: color-mix(in srgb, var(--color-text-primary) 12%, transparent);
    }

    @media (max-width: 576px) {
      width: 100%;
    }
  }
}

.download-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: var(--space-4) var(--space-5) var(--space-5);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);

  &--native {
    border-color: transparent;
    background: var(--color-surface-hover);
  }

  &__title {
    margin: 0;
    font-size: var(--text-base);
    font-weight: var(--font-weight-semibold);
  }

  &__text,
  &__help {
    margin: var(--space-1) 0 0;
    font-size: var(--text-sm);
    line-height: 1.5;
  }

  &__text {
    color: var(--color-text-secondary);
  }

  &__help {
    margin-top: var(--space-3);
  }

  &__btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    box-sizing: border-box;
    height: 44px;
    margin-top: var(--space-4);
    padding: 0 var(--space-5);
    border: 0;
    border-radius: var(--radius-control);
    background: color-mix(in srgb, var(--color-text-primary) 12%, transparent);
    color: var(--color-text-primary);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    text-decoration: none;
    cursor: pointer;

    transition:
      background-color var(--transition-fast),
      box-shadow var(--transition-fast);

    &:hover:not(:disabled) {
      background: color-mix(in srgb, var(--color-text-primary) 26%, transparent);
    }

    &:disabled {
      color: var(--color-text-secondary);
      cursor: default;
    }

    &--primary {
      background: var(--color-primary);
      color: var(--color-primary-foreground);

      &:hover:not(:disabled) {
        background: var(--color-primary);
        box-shadow: 0 0 0 4px color-mix(in srgb, var(--color-primary) 35%, transparent);
      }
    }
  }
}
</style>
