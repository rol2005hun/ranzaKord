<script setup lang="ts">
import LoginStadium from '@/features/auth/components/LoginStadium.vue';
import TermsModal from '@/features/auth/components/TermsModal.vue';

definePageMeta({
  layout: 'auth'
});

const { t, locale, setLocale } = useI18n({ useScope: 'global' });
useHead({ title: t('core.nav.signIn') });

const { loginWithRanzaKonnect, isAuthenticated, isTauri } = useAuth();

const themeStore = useThemeStore();

const isRedirecting = ref(false);
const rememberMe = ref(false);
const acceptedTerms = ref(false);
const showTermsModal = ref(false);

const redirectingText = computed(() =>
  isTauri.value ? t('auth.login.openingInBrowser') : t('auth.login.redirecting')
);

const handleLogin = () => {
  if (!acceptedTerms.value) {
    const toast = useToast();
    toast.danger(t('auth.login.termsRequired'));
    return;
  }
  isRedirecting.value = true;
  loginWithRanzaKonnect(rememberMe.value);
};

const handleDemoLogin = async () => {
  const authStore = useAuthStore();
  authStore.loginAsDemo();
  await navigateTo('/');
};

const handleCloseWindow = async () => {
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  await getCurrentWindow().close();
};

const handleWindowFocus = () => {
  if (isRedirecting.value && isTauri.value) {
    isRedirecting.value = false;
  }
};

let unlistenTauriFocus: (() => void) | null = null;

onMounted(async () => {
  if (import.meta.client) {
    window.addEventListener('focus', handleWindowFocus);

    if (isTauri.value) {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      unlistenTauriFocus = await getCurrentWindow().onFocusChanged(({ payload: focused }) => {
        if (focused && isRedirecting.value) {
          isRedirecting.value = false;
        }
      });
    }
  }
});

onUnmounted(() => {
  if (import.meta.client) {
    window.removeEventListener('focus', handleWindowFocus);
    if (unlistenTauriFocus) {
      unlistenTauriFocus();
    }
  }
});

if (isAuthenticated.value) {
  await navigateTo('/');
}
</script>

<template>
  <div id="main-content" class="login-page">
    <div class="login-page__lang-toggle">
      <button :class="{ active: locale === 'en' }" @click="setLocale('en')">EN</button>
      <button :class="{ active: locale === 'hu' }" @click="setLocale('hu')">HU</button>
    </div>

    <Transition name="login-fade" mode="out-in">
      <div
        v-if="isRedirecting && isTauri"
        key="tauri-waiting"
        class="login-page__card login-page__card--tauri">
        <div class="login-page__tauri-icon">
          <AppIcon name="ph:globe-hemisphere-west-duotone" class="login-page__tauri-globe" />
          <div class="login-page__tauri-pulse" />
        </div>

        <h1 class="login-page__title">
          {{ $t('auth.login.openingInBrowser') }}
        </h1>
        <p class="login-page__subtitle login-page__subtitle--tauri">
          {{
            $t(
              'auth.login.tauriBrowserHint',
              'Complete sign in in the browser window that just opened, then return here.'
            )
          }}
        </p>

        <div class="login-page__tauri-steps">
          <div class="login-page__tauri-step">
            <div class="login-page__tauri-step-num">1</div>
            <span>{{ $t('auth.login.tauriStep1', 'Sign in in the browser') }}</span>
          </div>
          <div class="login-page__tauri-step-arrow">
            <AppIcon name="ph:arrow-right" />
          </div>
          <div class="login-page__tauri-step">
            <div class="login-page__tauri-step-num">2</div>
            <span>{{ $t('auth.login.tauriStep2', 'Return to ranzaKord') }}</span>
          </div>
        </div>

        <AppButton
          id="login-close-window"
          class="login-page__btn login-page__btn--close"
          variant="ghost"
          size="md"
          @click="handleCloseWindow">
          <AppIcon name="ph:x-circle" />
          {{ $t('auth.login.closeWindow', 'Close Window') }}
        </AppButton>
      </div>

      <div v-else key="login-card" class="login-page__card">
        <div class="login-page__logo">
          <AppIcon name="ph:music-note-fill" class="login-page__logo-icon" />
          <span class="login-page__logo-text">{{ $t('core.appName') }}</span>
        </div>

        <h1 class="login-page__title">
          {{ $t('auth.login.title') }}
        </h1>
        <p class="login-page__subtitle">{{ $t('auth.login.subtitle') }}</p>

        <div class="login-page__remember">
          <label class="login-page__remember-label">
            <input v-model="rememberMe" type="checkbox" class="login-page__remember-checkbox" />
            <span>{{ $t('auth.login.rememberMe') }}</span>
          </label>
        </div>

        <div class="login-page__terms">
          <label class="login-page__terms-label">
            <input v-model="acceptedTerms" type="checkbox" class="login-page__terms-checkbox" />
            <span class="login-page__terms-text">
              <i18n-t keypath="auth.login.termsText" tag="span" scope="global">
                <template #terms>
                  <a href="#" class="login-page__terms-link" @click.prevent="showTermsModal = true">
                    {{ $t('auth.login.termsLink') }}
                  </a>
                </template>
                <template #privacy>
                  <a href="#" class="login-page__terms-link" @click.prevent="showTermsModal = true">
                    {{ $t('auth.login.privacyLink') }}
                  </a>
                </template>
              </i18n-t>
            </span>
          </label>
        </div>

        <AppButton
          id="login-with-ranzakonnect"
          class="login-page__btn"
          :disabled="isRedirecting"
          size="lg"
          @click="handleLogin">
          <template v-if="isRedirecting">
            <AppSpinner size="sm" class="login-page__spinner" />
            {{ redirectingText }}
          </template>
          <template v-else>
            <AppIcon name="ph:key-fill" />
            {{ $t('auth.login.button') }}
          </template>
        </AppButton>

        <AppButton
          id="login-demo"
          class="login-page__btn login-page__btn--demo"
          variant="secondary"
          size="lg"
          @click="handleDemoLogin">
          <AppIcon name="ph:play-circle-duotone" />
          {{ $t('auth.login.demoButton', 'Próbáld ki a Demo-t') }}
        </AppButton>

        <p class="login-page__footer">{{ $t('auth.login.footer') }}</p>
      </div>
    </Transition>

    <LoginStadium v-if="themeStore.activeDecor === 'football'" />

    <TermsModal v-if="showTermsModal" @close="showTermsModal = false" />
  </div>
</template>

<style lang="scss" scoped>
.login-page {
  height: 100%;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  background-color: var(--color-bg);
  position: relative;
  overflow-y: auto;
  overflow-x: hidden;
  padding: var(--space-4);
  box-sizing: border-box;

  &__remember {
    width: 100%;
    margin-top: var(--space-2);
    margin-bottom: var(--space-2);
  }

  &__remember-label {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    cursor: pointer;
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
    user-select: none;
    transition: color var(--transition-base);

    &:hover {
      color: var(--color-text-primary);
    }
  }

  &__remember-checkbox {
    width: 16px;
    height: 16px;
    cursor: pointer;
    accent-color: var(--color-primary);
  }

  &__terms {
    width: 100%;
    margin-bottom: var(--space-4);
  }

  &__terms-label {
    display: flex;
    align-items: flex-start;
    justify-content: center;
    gap: var(--space-2);
    cursor: pointer;
    font-size: var(--text-sm);
    color: var(--color-text-secondary);
    user-select: none;
    text-align: left;
  }

  &__terms-checkbox {
    width: 16px;
    height: 16px;
    cursor: pointer;
    accent-color: var(--color-primary);
    margin-top: 2px;
    flex-shrink: 0;
  }

  &__terms-text {
    line-height: 1.4;
  }

  &__terms-link {
    color: var(--color-text-primary);
    text-decoration: underline;
    text-underline-offset: 2px;
    font-weight: var(--font-weight-medium);
    transition: color var(--transition-fast);

    &:hover {
      color: var(--color-primary-hover, var(--color-primary));
    }

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
      border-radius: var(--radius-xs);
    }
  }

  &__card {
    position: relative;
    z-index: 1;
    margin: auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-5);
    padding: var(--space-8) var(--space-8);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xl);
    max-width: 420px;
    width: 100%;
    text-align: center;

    @media (max-height: 680px) {
      gap: var(--space-3);
      padding: var(--space-6) var(--space-6);
    }
  }

  &__logo {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    margin-bottom: var(--space-2);

    @media (max-height: 680px) {
      margin-bottom: 0;
    }
  }

  &__logo-icon {
    font-size: 2.5rem;
    color: var(--color-primary);

    @media (max-height: 680px) {
      font-size: 1.75rem;
    }
  }

  &__logo-text {
    font-size: var(--text-2xl);
    font-weight: var(--font-weight-heading);
    letter-spacing: var(--heading-spacing);
    color: var(--color-text-primary);
    display: flex;
    align-items: center;

    @media (max-height: 680px) {
      font-size: var(--text-xl);
    }
  }

  &__title {
    font-size: var(--text-2xl);
    font-family: var(--font-heading);
    font-weight: var(--font-weight-heading);
    letter-spacing: var(--heading-spacing);
    color: var(--color-text-primary);
    line-height: var(--leading-tight);

    @media (max-height: 680px) {
      font-size: var(--text-xl);
    }
  }

  &__subtitle {
    font-size: var(--text-base);
    color: var(--color-text-secondary);

    @media (max-height: 680px) {
      font-size: var(--text-sm);
    }
  }

  &__btn {
    width: 100%;

    &--demo {
      margin-top: calc(var(--space-2) * -1);
    }

    &--close {
      margin-top: var(--space-2);
      color: var(--color-text-secondary);
      font-size: var(--text-sm);
      opacity: 0.7;
      transition: opacity var(--transition-base);

      &:hover {
        opacity: 1;
        color: var(--color-text-primary);
      }
    }
  }

  &__card--tauri {
    gap: var(--space-5);
  }

  &__tauri-icon {
    position: relative;
    width: 72px;
    height: 72px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: var(--space-2);
  }

  &__tauri-globe {
    font-size: 3rem;
    color: var(--color-primary);
    position: relative;
    z-index: 1;
    animation: tauri-globe-spin 6s linear infinite;
  }

  &__tauri-pulse {
    position: absolute;
    inset: -8px;
    border-radius: var(--radius-full);
    border: 2px solid var(--color-primary);
    opacity: 0;
    animation: tauri-pulse 2s ease-out infinite;
  }

  &__subtitle--tauri {
    font-size: var(--text-sm);
    max-width: 300px;
    line-height: 1.6;
  }

  &__tauri-steps {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-5);
    background: var(--color-surface-elevated, var(--color-surface));
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    width: 100%;
  }

  &__tauri-step {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex: 1;
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
    font-weight: var(--font-weight-medium);
  }

  &__tauri-step-num {
    width: 22px;
    height: 22px;
    border-radius: var(--radius-full);
    background: var(--color-primary);
    color: var(--color-primary-foreground);
    font-size: 11px;
    font-weight: var(--font-weight-bold);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  &__tauri-step-arrow {
    color: var(--color-text-muted, var(--color-text-secondary));
    opacity: 0.4;
    font-size: 1rem;
    flex-shrink: 0;
  }

  &__spinner {
    --spinner-color: currentColor;
  }

  &__footer {
    font-size: var(--text-xs);
    color: var(--color-text-secondary);
    margin-top: var(--space-2);
  }

  &__lang-toggle {
    position: absolute;
    top: calc(var(--safe-area-top, 0px) + var(--space-4));
    right: var(--space-4);
    display: flex;
    gap: var(--space-1);
    z-index: 10;
    background: var(--color-surface-glass);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-full);
    padding: var(--space-1);
    backdrop-filter: blur(12px);

    button {
      padding: var(--space-1) var(--space-3);
      font-size: var(--text-xs);
      font-weight: var(--font-weight-bold);
      color: var(--color-text-secondary);
      border-radius: var(--radius-full);
      background: transparent;
      border: none;
      cursor: pointer;
      transition: all var(--transition-base);

      &:hover {
        color: var(--color-text-primary);
      }

      &.active {
        color: var(--color-text-primary);
        background: var(--color-surface-hover);
        box-shadow: var(--shadow-sm);
      }
    }
  }
}

.login-fade-enter-active,
.login-fade-leave-active {
  transition:
    opacity 0.3s ease,
    transform 0.3s ease;
}

.login-fade-enter-from {
  opacity: 0;
  transform: translateY(12px) scale(0.98);
}

.login-fade-leave-to {
  opacity: 0;
  transform: translateY(-8px) scale(0.98);
}

@keyframes tauri-globe-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes tauri-pulse {
  0% {
    opacity: 0.6;
    transform: scale(1);
  }
  100% {
    opacity: 0;
    transform: scale(1.5);
  }
}
</style>
