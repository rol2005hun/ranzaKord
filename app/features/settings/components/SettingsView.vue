<script setup lang="ts">
import type { SettingsTab } from '@/features/settings/types/settings.types';

const authStore = useAuthStore();
const route = useRoute();

const tabs = computed<SettingsTab[]>(() => {
  const base: SettingsTab[] = [
    { id: 'account', label: 'settings.categories.account', icon: 'ph:user' },
    { id: 'appearance', label: 'settings.categories.appearance', icon: 'ph:palette' },
    { id: 'player', label: 'settings.categories.player', icon: 'ph:play-circle' },
    { id: 'audio', label: 'settings.categories.audio', icon: 'ph:sliders-horizontal' },
    { id: 'info', label: 'settings.categories.info', icon: 'ph:info' }
  ];
  if (authStore.isDeveloper) {
    base.push({ id: 'youtube', label: 'settings.categories.youtube', icon: 'ph:youtube-logo' });
  }
  return base;
});

const activeTab = computed(
  () => tabs.value.find(({ id }) => id === route.query.tab)?.id ?? 'account'
);

const contentRef = ref<HTMLElement | null>(null);
const tabsRef = ref<HTMLElement | null>(null);
const { x: tabsOffset, arrivedState, measure } = useScroll(tabsRef);
const isScrollable = computed(() => !arrivedState.left || !arrivedState.right);

function scrollTabs(direction: 1 | -1): void {
  const track = tabsRef.value;
  track?.scrollBy({ left: direction * track.clientWidth * 0.75, behavior: 'smooth' });
}

function onTabsWheel(event: WheelEvent): void {
  if (event.shiftKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
  if (event.deltaY > 0 ? arrivedState.right : arrivedState.left) return;
  event.preventDefault();
  tabsOffset.value += event.deltaY;
}

function revealActiveTab(behavior: ScrollBehavior): void {
  const track = tabsRef.value;
  const tab = track?.querySelector<HTMLElement>('[aria-current="page"]');
  if (!track || !tab) return;
  track.scrollTo({
    left: tab.offsetLeft - (track.clientWidth - tab.offsetWidth) / 2,
    behavior
  });
}

useResizeObserver(tabsRef, () => {
  measure();
  revealActiveTab('instant');
});

watch(
  activeTab,
  () => {
    revealActiveTab('smooth');
    if (contentRef.value) contentRef.value.scrollTop = 0;
  },
  { flush: 'post' }
);
watch(tabs, () => measure(), { flush: 'post' });
</script>

<template>
  <div class="settings">
    <div class="settings__header">
      <h1 class="settings__title">{{ $t('settings.title') }}</h1>
      <div v-if="isScrollable" class="settings__arrows">
        <button
          type="button"
          class="settings__arrow"
          :disabled="arrivedState.left"
          :aria-label="$t('core.actions.scrollLeft')"
          @click="scrollTabs(-1)">
          <AppIcon name="ph:caret-left-bold" />
        </button>
        <button
          type="button"
          class="settings__arrow"
          :disabled="arrivedState.right"
          :aria-label="$t('core.actions.scrollRight')"
          @click="scrollTabs(1)">
          <AppIcon name="ph:caret-right-bold" />
        </button>
      </div>
    </div>

    <div class="settings__layout">
      <nav
        ref="tabsRef"
        class="settings__nav"
        :aria-label="$t('settings.title')"
        @wheel="onTabsWheel">
        <NuxtLink
          v-for="tab in tabs"
          :key="tab.id"
          :to="{ path: '/settings', query: { tab: tab.id } }"
          replace
          class="settings__tab"
          :class="{ 'settings__tab--active': activeTab === tab.id }"
          :aria-current="activeTab === tab.id ? 'page' : undefined">
          <AppIcon :name="tab.icon" class="settings__tab-icon" />
          {{ $t(tab.label) }}
        </NuxtLink>
      </nav>

      <div
        ref="contentRef"
        class="settings__content"
        role="region"
        tabindex="0"
        :aria-label="$t(tabs.find(({ id }) => id === activeTab)?.label ?? 'settings.title')">
        <AccountSettings v-if="activeTab === 'account'" />
        <AppearanceSettings v-else-if="activeTab === 'appearance'" />
        <PlayerSettings v-else-if="activeTab === 'player'" />
        <AudioSettings v-else-if="activeTab === 'audio'" />
        <InfoSettings v-else-if="activeTab === 'info'" />
        <YouTubeSettings v-else-if="activeTab === 'youtube'" />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.settings {
  --btn-radius: var(--radius-control);
  --btn-border-width: 0;
  --btn-padding-y-md: 0.75rem;
  --btn-secondary-background: var(--color-surface-hover);
  --btn-secondary-background-hover: var(--color-surface-raised);
  --select-radius: var(--radius-control);
  --select-border-width: 0;
  --select-bg: var(--color-surface-hover);
  --select-padding-y: 0.7rem;
  --select-padding-x: var(--space-4);
  --toggle-width: 48px;
  --toggle-height: 28px;
  --toggle-inset: 4px;

  position: absolute;
  inset: var(--space-4) 0 0;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  padding: var(--page-padding);
  padding-bottom: 0;

  &__layout {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }

  &__content {
    flex: 1;
    min-width: 0;
    min-height: 0;
    margin-right: calc(var(--page-gutter) * -1);
    padding: 0 var(--page-gutter) var(--space-8) 0;
    overflow-y: auto;
    overscroll-behavior: contain;

    &:focus-visible {
      outline-offset: -2px;
    }

    > :deep(*) {
      max-width: 680px;
    }
  }

  &__header {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    margin-bottom: var(--space-4);
  }

  &__arrows {
    display: flex;
    flex-shrink: 0;
    gap: var(--space-2);
  }

  &__arrow {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-play);
    background: var(--color-surface);
    color: var(--color-text-primary);
    cursor: pointer;

    &:hover:not(:disabled) {
      background: var(--color-surface-hover);
    }

    &:disabled {
      opacity: 0.35;
      cursor: default;
    }
  }

  &__title {
    font-size: var(--text-page);
    line-height: 1.1;
  }

  &__nav {
    position: relative;
    display: flex;
    flex-shrink: 0;
    gap: var(--space-2);
    margin: 0 calc(var(--page-gutter) * -1) var(--space-6);
    padding: 4px var(--page-gutter);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }

  &__tab {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
    padding: 0 var(--space-4);
    border-radius: var(--radius-control);
    background: var(--color-surface);
    color: var(--color-text-primary);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    text-decoration: none;
    white-space: nowrap;

    &:hover {
      background: var(--color-surface-hover);
    }

    &--active,
    &--active:hover {
      background: var(--color-text-primary);
      color: var(--color-bg);
    }
  }

  &__tab-icon {
    font-size: 1.125rem;
  }

  @container page (min-width: 780px) {
    &__layout {
      display: grid;
      grid-template-rows: minmax(0, 1fr);
      grid-template-columns: 220px minmax(0, 1fr);
      gap: clamp(var(--space-8), 5cqi, 3.5rem);
    }

    &__header {
      margin-bottom: var(--space-6);
    }

    &__nav {
      flex-direction: column;
      gap: 2px;
      margin: 0 0 0 calc(var(--space-3) * -1);
      padding: 0;
      overflow: hidden auto;
    }

    &__tab {
      min-height: 44px;
      padding: 0 var(--space-3);
      gap: var(--space-3);
      border-radius: var(--radius-lg);
      background: none;
      color: var(--color-text-secondary);
      font-size: var(--text-base);

      &:hover {
        color: var(--color-text-primary);
      }

      &--active,
      &--active:hover {
        background: var(--color-surface-hover);
        color: var(--color-text-primary);
      }
    }
  }
}
</style>
