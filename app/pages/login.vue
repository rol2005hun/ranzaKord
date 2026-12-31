<script setup lang="ts">
import LoginArtwork from '@/features/auth/components/LoginArtwork.vue';
import LoginLink from '@/features/auth/components/LoginLink.vue';
import LoginStadium from '@/features/auth/components/LoginStadium.vue';
import TermsModal from '@/features/auth/components/TermsModal.vue';

definePageMeta({
  layout: 'auth'
});

const { t, locale, setLocale } = useI18n({ useScope: 'global' });
useHead({ title: t('core.nav.signIn') });

const { getLoginUrl, loginWithRanzaKonnect, isAuthenticated, isTauri } = useAuth();

const themeStore = useThemeStore();

const isRedirecting = ref(false);
const rememberMe = ref(false);
const loginLink = ref('');
const acceptedTerms = ref(false);
const showTermsModal = ref(false);

const redirectingText = computed(() =>
  isTauri.value ? t('auth.login.openingInBrowser') : t('auth.login.redirecting')
);

const handleLogin = async (): Promise<void> => {
  if (!acceptedTerms.value) {
    const toast = useToast();
    toast.danger(t('auth.login.termsRequired'));
    return;
  }
  isRedirecting.value = true;
  if (isTauri.value) loginLink.value = getLoginUrl(rememberMe.value);
  try {
    await loginWithRanzaKonnect(rememberMe.value);
  } catch {
    isRedirecting.value = false;
    useToast().danger(t('auth.login.browserFailed'));
  }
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
    <section class="login-page__side">
      <div class="login-page__top">
        <span class="login-page__brand">{{ $t('core.appName') }}</span>
        <div class="login-page__languages" role="group" :aria-label="$t('auth.login.language')">
          <button
            type="button"
            class="login-page__language"
            :aria-pressed="locale === 'en'"
            @click="setLocale('en')">
            EN
          </button>
          <button
            type="button"
            class="login-page__language"
            :aria-pressed="locale === 'hu'"
            @click="setLocale('hu')">
            HU
          </button>
        </div>
      </div>

      <Transition name="login-fade" mode="out-in">
        <div v-if="isRedirecting && isTauri" key="tauri-waiting" class="login-page__form">
          <h1 class="login-page__title">{{ $t('auth.login.openingInBrowser') }}</h1>
          <p class="login-page__subtitle">{{ $t('auth.login.tauriBrowserHint') }}</p>

          <ol class="login-page__steps">
            <li class="login-page__step">
              <span class="login-page__step-number" aria-hidden="true">1</span>
              {{ $t('auth.login.tauriStep1') }}
            </li>
            <li class="login-page__step">
              <span class="login-page__step-number" aria-hidden="true">2</span>
              {{ $t('auth.login.tauriStep2') }}
            </li>
          </ol>

          <LoginLink :url="loginLink" />

          <AppButton
            id="login-close-window"
            class="login-page__btn"
            variant="secondary"
            size="lg"
            @click="handleCloseWindow">
            {{ $t('auth.login.closeWindow') }}
          </AppButton>
        </div>

        <div v-else key="login-form" class="login-page__form">
          <h1 class="login-page__title">{{ $t('auth.login.title') }}</h1>
          <p class="login-page__subtitle">{{ $t('auth.login.subtitle') }}</p>

          <div class="login-page__check">
            <input
              id="login-terms"
              v-model="acceptedTerms"
              type="checkbox"
              class="login-page__checkbox login-page__terms-checkbox" />
            <label for="login-terms">
              <i18n-t keypath="auth.login.termsText" tag="span" scope="global">
                <template #terms>
                  <button
                    type="button"
                    class="login-page__terms-link"
                    @click.prevent="showTermsModal = true">
                    {{ $t('auth.login.termsLink') }}
                  </button>
                </template>
                <template #privacy>
                  <button
                    type="button"
                    class="login-page__terms-link"
                    @click.prevent="showTermsModal = true">
                    {{ $t('auth.login.privacyLink') }}
                  </button>
                </template>
              </i18n-t>
            </label>
          </div>
          <div class="login-page__check">
            <input
              id="login-remember"
              v-model="rememberMe"
              type="checkbox"
              class="login-page__checkbox" />
            <label for="login-remember">{{ $t('auth.login.rememberMe') }}</label>
          </div>

          <AppButton
            id="login-with-ranzakonnect"
            class="login-page__btn login-page__btn--main"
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

          <LoginLink v-if="loginLink" :url="loginLink" />

          <AppButton
            id="login-demo"
            class="login-page__btn"
            variant="secondary"
            size="lg"
            @click="handleDemoLogin">
            {{ $t('auth.login.demoButton') }}
          </AppButton>
        </div>
      </Transition>
    </section>

    <div class="login-page__art" aria-hidden="true">
      <LoginStadium v-if="themeStore.activeDecor === 'football'" />
      <LoginArtwork v-else />
    </div>

    <TermsModal v-model="showTermsModal" @accept="acceptedTerms = true" />
  </div>
</template>

<style lang="scss" scoped>
.login-page {
  position: relative;
  display: grid;
  flex: 1;
  grid-template-columns: minmax(26rem, 5fr) 7fr;
  min-height: 0;
  background: var(--color-bg);

  &__side {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    min-width: 0;
    padding: var(--space-6) var(--space-8);
    overflow-y: auto;
  }

  &__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__brand {
    color: var(--color-text-primary);
    font-size: var(--text-lg);
    font-weight: var(--font-weight-semibold);
  }

  &__languages {
    display: flex;
    gap: var(--space-1);
  }

  &__language {
    min-width: 44px;
    height: 44px;
    border: 0;
    border-radius: var(--radius-control);
    background: none;
    color: var(--color-text-secondary);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    cursor: pointer;

    &:hover {
      color: var(--color-text-primary);
    }

    &[aria-pressed='true'] {
      background: var(--color-surface-raised);
      color: var(--color-text-primary);
    }
  }

  &__form {
    display: flex;
    flex-direction: column;
    width: 100%;
    max-width: 25rem;
    margin: auto;
    padding: var(--space-6) 0;
    color: var(--color-text-primary);
  }

  &__title {
    margin: 0;
    font-family: var(--font-heading);
    font-size: clamp(2.375rem, 3.6vw, 3.5rem);
    font-weight: var(--font-weight-heading);
    letter-spacing: var(--heading-spacing);
    line-height: 1.08;
    text-wrap: balance;
  }

  &__subtitle {
    margin: var(--space-3) 0 var(--space-6);
    color: var(--color-text-secondary);
    font-size: 1.0625rem;
  }

  &__check {
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
    padding: 0.4rem 0;
    font-size: var(--text-sm);
    line-height: 1.45;

    label {
      cursor: pointer;
    }
  }

  &__checkbox {
    flex-shrink: 0;
    width: 20px;
    height: 20px;
    margin: 0;
    accent-color: var(--color-primary);
    cursor: pointer;
  }

  &__terms-link {
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
  }

  &__btn {
    --btn-radius: var(--radius-control);

    width: 100%;
    min-height: 52px;
    margin-top: var(--space-3);

    &--main {
      margin-top: var(--space-5);
    }
  }

  :deep(.login-link) {
    margin-top: var(--space-4);
  }

  &__spinner {
    --spinner-color: currentColor;
  }

  &__steps {
    display: grid;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__step {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  &__step-number {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--color-surface-raised);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
  }

  &__art {
    position: relative;
    min-height: 0;
    overflow: hidden;
  }

  @media (max-width: 800px) {
    display: flex;
    flex-direction: column-reverse;
    overflow-y: auto;

    &__side {
      flex: none;
      padding: var(--space-4) var(--space-6) calc(var(--space-5) + var(--safe-area-bottom, 0px));
      overflow: visible;
    }

    &__top {
      position: absolute;
      z-index: 1;
      top: calc(var(--space-3) + var(--safe-area-top, 0px));
      right: var(--space-3);
    }

    &__brand {
      display: none;
    }

    &__languages {
      padding: var(--space-1);
      border-radius: var(--radius-control);
      background: var(--color-bg);
    }

    &__form {
      max-width: 30rem;
      margin: 0 auto;
      padding: 0;
    }

    &__title {
      font-size: 2.125rem;
    }

    &__subtitle {
      margin: var(--space-2) 0 var(--space-4);
      font-size: var(--text-base);
    }

    &__art {
      flex: 1 0 150px;
    }
  }
}

[data-layout='cover'] .login-page__art {
  margin: var(--space-4) var(--space-4) var(--space-4) 0;
  border-radius: var(--radius-xl);
  background: var(--color-hero);

  @media (max-width: 800px) {
    margin: var(--space-3) var(--space-3) 0;
  }
}

[data-layout='studio'] .login-page__art {
  border-left: 1px solid var(--color-border);

  @media (max-width: 800px) {
    border-bottom: 1px solid var(--color-border);
    border-left: 0;
  }
}

.login-fade-enter-active,
.login-fade-leave-active {
  transition: opacity 0.2s ease;
}

.login-fade-enter-from,
.login-fade-leave-to {
  opacity: 0;
}
</style>
