<script setup lang="ts">
import { isTauriApp } from '@/utils/tauri';

const { updateInfo, showWebBanner, installUpdate, dismissWebBanner } = useAppUpdate();

const isVisible = computed(
  () =>
    import.meta.client &&
    !isTauriApp() &&
    showWebBanner.value &&
    updateInfo.value.available &&
    updateInfo.value.readyToInstall
);
</script>

<template>
  <Teleport to="body">
    <Transition name="web-update">
      <aside
        v-if="isVisible"
        class="web-update"
        role="status"
        aria-live="polite"
        :aria-label="$t('updater.webUpdateTitle')">
        <div class="web-update__icon">
          <AppIcon name="ph:arrows-clockwise-bold" />
        </div>

        <div class="web-update__content">
          <p class="web-update__title">{{ $t('updater.webUpdateTitle') }}</p>
          <p class="web-update__subtitle">{{ $t('updater.webUpdateSubtitle') }}</p>
        </div>

        <div class="web-update__actions">
          <AppButton size="sm" variant="primary" @click="installUpdate">
            <AppIcon name="ph:arrow-clockwise-bold" />
            <span>{{ $t('updater.webUpdateAction') }}</span>
          </AppButton>

          <button
            type="button"
            class="web-update__close"
            :aria-label="$t('core.actions.close')"
            :data-tooltip="$t('core.actions.close')"
            data-tooltip-position="top"
            @click="dismissWebBanner">
            <AppIcon name="ph:x-bold" />
          </button>
        </div>
      </aside>
    </Transition>
  </Teleport>
</template>

<style scoped lang="scss">
.web-update {
  position: fixed;
  right: var(--space-4);
  bottom: calc(var(--player-height) + var(--tabs-height) + var(--space-4));
  z-index: var(--z-toast);
  display: flex;
  align-items: center;
  gap: var(--space-3);
  max-width: min(26rem, calc(100vw - var(--space-8)));
  padding: var(--space-3) var(--space-4);
  background: color-mix(in srgb, var(--color-surface) 88%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-primary) 35%, var(--color-border));
  border-radius: var(--radius-xl, var(--radius-lg));
  box-shadow:
    0 12px 32px rgba(0, 0, 0, 0.35),
    0 0 0 1px color-mix(in srgb, var(--color-primary) 12%, transparent);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    border-radius: var(--radius-lg);
    background: color-mix(in srgb, var(--color-primary) 16%, transparent);
    color: var(--color-primary);
    font-size: 1.125rem;
  }

  &__content {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    flex: 1;
  }

  &__title {
    margin: 0;
    font-size: var(--font-size-sm, 0.875rem);
    font-weight: 600;
    color: var(--color-text-primary);
    line-height: 1.25;
  }

  &__subtitle {
    margin: 0;
    font-size: var(--font-size-xs, 0.75rem);
    color: var(--color-text-secondary);
    line-height: 1.3;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-shrink: 0;
  }

  &__close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: none;
    border-radius: var(--radius-full, 9999px);
    background: transparent;
    color: var(--color-text-secondary);
    cursor: pointer;
    transition:
      background-color 0.15s ease,
      color 0.15s ease;

    &:hover {
      background: color-mix(in srgb, var(--color-text-primary) 10%, transparent);
      color: var(--color-text-primary);
    }
  }
}

.web-update-enter-active,
.web-update-leave-active {
  transition:
    opacity 0.24s ease,
    transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.web-update-enter-from,
.web-update-leave-to {
  opacity: 0;
  transform: translateY(14px) scale(0.97);
}

@media (max-width: 768px) {
  .web-update {
    left: var(--space-3);
    right: var(--space-3);
    bottom: calc(var(--player-height) + var(--tabs-height) + var(--space-4));
    max-width: none;
  }
}
</style>
