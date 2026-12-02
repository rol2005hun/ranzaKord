<script setup lang="ts">
import type { SidebarBackgroundMode, VisualizerStyle } from '@/features/core/types/layout.types';

interface Props {
  modelValue: SidebarBackgroundMode;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: SidebarBackgroundMode): void;
}>();

const layoutStore = useLayoutStore();

const VISUALIZER_STYLES: readonly VisualizerStyle[] = ['circle', 'bars', 'wave', 'particles'];

const STYLE_ICONS: Record<VisualizerStyle, string> = {
  circle: 'ph:circle-bold',
  bars: 'ph:chart-bar-bold',
  wave: 'ph:wave-sine-bold',
  particles: 'ph:sparkle-bold'
};

const CLOSE_DELAY_MS = 220;

const isOpen = ref<boolean>(false);
const rootRef = ref<HTMLElement | null>(null);
let closeTimer: ReturnType<typeof setTimeout> | null = null;

const isVisualizerActive = computed<boolean>(() => props.modelValue === 'visualizer');
const isVideoActive = computed<boolean>(() => props.modelValue === 'musicvideo');

function cancelClose(): void {
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
}

function scheduleClose(): void {
  cancelClose();
  closeTimer = setTimeout(() => {
    isOpen.value = false;
  }, CLOSE_DELAY_MS);
}

function openMenu(): void {
  cancelClose();
  isOpen.value = true;
}

function toggleMenu(): void {
  cancelClose();
  isOpen.value = !isOpen.value;
}

function selectVisualizer(): void {
  emit('update:modelValue', 'visualizer');
}

function selectVideo(): void {
  isOpen.value = false;
  emit('update:modelValue', 'musicvideo');
}

function selectStyle(style: VisualizerStyle): void {
  layoutStore.setVisualizerStyle(style);
  emit('update:modelValue', 'visualizer');
  isOpen.value = false;
}

onClickOutside(rootRef, () => {
  isOpen.value = false;
});

onBeforeUnmount(() => {
  cancelClose();
});
</script>

<template>
  <div
    ref="rootRef"
    class="background-mode-selector"
    @mouseenter="cancelClose"
    @mouseleave="scheduleClose">
    <div
      class="background-mode-selector__split"
      :class="{ 'background-mode-selector__split--active': isVisualizerActive }">
      <button
        type="button"
        class="background-mode-selector__main"
        :aria-label="$t('player.backgroundModeVisualizer')"
        :data-tooltip="$t('player.backgroundModeVisualizer')"
        data-tooltip-position="bottom"
        @click="selectVisualizer">
        <AppIcon name="ph:waveform-bold" />
      </button>
      <button
        type="button"
        class="background-mode-selector__chevron"
        :class="{ 'background-mode-selector__chevron--open': isOpen }"
        :aria-label="$t('player.visualizerStyle')"
        :aria-expanded="isOpen"
        aria-haspopup="menu"
        @mouseenter="openMenu"
        @click="toggleMenu">
        <AppIcon name="ph:caret-down-bold" />
      </button>
    </div>

    <span class="background-mode-selector__divider" aria-hidden="true"></span>

    <button
      type="button"
      class="background-mode-selector__video"
      :class="{ 'background-mode-selector__video--active': isVideoActive }"
      :aria-label="$t('player.backgroundModeMusicVideo')"
      :data-tooltip="$t('player.backgroundModeMusicVideo')"
      data-tooltip-position="bottom"
      @click="selectVideo">
      <AppIcon name="ph:film-slate-bold" />
    </button>

    <Transition name="background-mode-selector-menu">
      <div v-if="isOpen" class="background-mode-selector__menu" role="menu">
        <button
          v-for="style in VISUALIZER_STYLES"
          :key="style"
          type="button"
          class="background-mode-selector__option"
          :class="{
            'background-mode-selector__option--active':
              layoutStore.visualizerStyle === style && isVisualizerActive
          }"
          role="menuitemradio"
          :aria-checked="layoutStore.visualizerStyle === style"
          @click="selectStyle(style)">
          <AppIcon :name="STYLE_ICONS[style]" class="background-mode-selector__option-icon" />
          <span>{{ $t(`player.visualizerStyles.${style}`) }}</span>
        </button>
      </div>
    </Transition>
  </div>
</template>

<style scoped lang="scss">
.background-mode-selector {
  --selector-size: 36px;
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-1);
  background: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: var(--radius-full);

  &__split {
    display: flex;
    align-items: center;
    border-radius: var(--radius-full);
    transition: background-color var(--transition-fast);

    &--active {
      background: color-mix(in srgb, var(--color-primary) 18%, transparent);

      .background-mode-selector__main,
      .background-mode-selector__chevron {
        color: var(--color-primary);
      }
    }
  }

  &__main,
  &__video {
    width: var(--selector-size);
    height: var(--selector-size);
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: var(--radius-full);
    background: transparent;
    color: rgba(255, 255, 255, 0.6);
    font-size: 1.15rem;
    cursor: pointer;
    transition:
      color var(--transition-fast),
      background-color var(--transition-fast);

    &:hover {
      color: white;
      background: rgba(255, 255, 255, 0.1);
    }
  }

  &__video--active {
    color: var(--color-primary);
    background: color-mix(in srgb, var(--color-primary) 18%, transparent);

    &:hover {
      color: var(--color-primary);
    }
  }

  &__chevron {
    width: 22px;
    height: var(--selector-size);
    margin-left: -4px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: var(--radius-full);
    background: transparent;
    color: rgba(255, 255, 255, 0.5);
    font-size: 0.8rem;
    cursor: pointer;
    transition:
      color var(--transition-fast),
      background-color var(--transition-fast);

    &:hover {
      color: white;
      background: rgba(255, 255, 255, 0.1);
    }

    :deep(svg) {
      transition: transform var(--transition-fast);
    }

    &--open :deep(svg) {
      transform: rotate(180deg);
    }
  }

  &__divider {
    width: 1px;
    height: 18px;
    background: rgba(255, 255, 255, 0.12);
    margin: 0 2px;
  }

  &__menu {
    position: absolute;
    top: calc(100% + var(--space-2));
    right: 0;
    min-width: 11rem;
    padding: var(--space-2);
    display: flex;
    flex-direction: column;
    gap: 2px;
    background: rgba(20, 20, 24, 0.94);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: var(--radius-lg);
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
    z-index: 30;

    &::before {
      content: '';
      position: absolute;
      top: calc(-1 * var(--space-2));
      left: 0;
      right: 0;
      height: var(--space-2);
    }
  }

  &__option {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    padding: var(--space-2) var(--space-3);
    border: none;
    border-radius: var(--radius-full);
    background: transparent;
    color: rgba(255, 255, 255, 0.8);
    font-size: var(--text-sm);
    text-align: left;
    white-space: nowrap;
    cursor: pointer;
    transition:
      color var(--transition-fast),
      background-color var(--transition-fast);

    &:hover {
      color: white;
      background: rgba(255, 255, 255, 0.1);
    }

    &--active {
      color: var(--color-primary);
      background: color-mix(in srgb, var(--color-primary) 18%, transparent);

      &:hover {
        color: var(--color-primary);
      }
    }
  }

  &__option-icon {
    font-size: 1.1rem;
    flex-shrink: 0;
  }
}

.background-mode-selector-menu-enter-active,
.background-mode-selector-menu-leave-active {
  transition:
    opacity var(--transition-fast),
    transform var(--transition-fast);
}

.background-mode-selector-menu-enter-from,
.background-mode-selector-menu-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
