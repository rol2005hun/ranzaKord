<script setup lang="ts">
const layoutStore = useLayoutStore();
const { sidebarWidth, isSidebarExpanded: isExpanded } = storeToRefs(layoutStore);

const isDragging = ref(false);

function startDrag(): void {
  isDragging.value = true;
  document.body.style.cursor = 'ew-resize';
  document.body.style.userSelect = 'none';
  window.addEventListener('mousemove', onDrag);
  window.addEventListener('mouseup', stopDrag);
}

function onDrag(event: MouseEvent): void {
  if (isDragging.value) layoutStore.setSidebarWidth(event.clientX);
}

function stopDrag(): void {
  isDragging.value = false;
  document.body.style.cursor = '';
  document.body.style.userSelect = '';
  window.removeEventListener('mousemove', onDrag);
  window.removeEventListener('mouseup', stopDrag);
}

provide('sidebarExpanded', isExpanded);
</script>

<template>
  <aside
    class="app-sidebar"
    :class="{ 'app-sidebar--expanded': isExpanded, 'app-sidebar--dragging': isDragging }"
    :style="{ width: `${sidebarWidth}px`, maxWidth: `${sidebarWidth}px` }">
    <div class="app-sidebar__header">
      <NuxtLink v-if="isExpanded" to="/" class="app-sidebar__brand">
        {{ $t('core.appName') }}
      </NuxtLink>
      <button
        type="button"
        class="app-sidebar__toggle"
        :aria-label="$t(isExpanded ? 'core.nav.collapseMenu' : 'core.nav.expandMenu')"
        :aria-expanded="isExpanded"
        :data-tooltip="$t(isExpanded ? 'core.nav.collapseMenu' : 'core.nav.expandMenu')"
        data-tooltip-position="right"
        @click="layoutStore.toggleSidebar()">
        <AppIcon name="ph:sidebar-simple" />
      </button>
    </div>

    <nav class="app-sidebar__nav">
      <slot name="default" :is-expanded="isExpanded" />
    </nav>

    <div class="app-sidebar__footer">
      <slot name="footer" :is-expanded="isExpanded" />
    </div>

    <div class="app-sidebar__resizer" @mousedown.prevent="startDrag"></div>
  </aside>
</template>

<style lang="scss">
.app-sidebar {
  z-index: var(--z-sidebar);
  width: 4.5rem;
  max-width: 4.5rem;
  flex-shrink: 0;
  background-color: var(--color-bg);
  border-right: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  position: sticky;
  top: 0;
  height: 100%;
  transition:
    width 0s,
    max-width 0s;

  &--expanded {
    transition: none;
  }

  &--dragging {
    transition: none;
  }

  &__text,
  &__user-info,
  &__logout {
    opacity: 0;
    max-width: 0;
    overflow: hidden;
    white-space: nowrap;
    transition: none;
  }

  &__text {
    margin-left: 0;
  }

  &__logout {
    padding: 0;
    margin: 0;
    border: 0;
    transition:
      background-color var(--transition-fast),
      color var(--transition-fast);
  }

  &--expanded {
    .app-sidebar__text,
    .app-sidebar__user-info {
      opacity: 1;
      max-width: 15rem;
      transition: none;
    }

    .app-sidebar__logout {
      opacity: 1;
      max-width: 15rem;
      padding: var(--space-2);
      transition:
        background-color var(--transition-fast),
        color var(--transition-fast);
    }

    .app-sidebar-item {
      width: calc(100% - 1.5rem);
    }
  }

  &__resizer {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    width: 4px;
    cursor: ew-resize;
    z-index: 10;
    background: transparent;
  }

  &__header {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    box-sizing: border-box;
    width: 100%;
    height: var(--topbar-height);
    padding: 0 0.75rem;
  }

  &--expanded &__header {
    justify-content: space-between;
    padding-left: 1.5rem;
  }

  &__brand {
    color: var(--color-text-primary);
    font-size: 1.0625rem;
    font-weight: var(--font-weight-semibold);
    text-decoration: none;
  }

  &__toggle {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: var(--radius-lg);
    background: none;
    color: var(--color-text-primary);
    font-size: 1.25rem;
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover);
    }
  }

  &__footer {
    position: sticky;
    bottom: 0;
    width: 100%;
    padding: var(--space-2) 0;
    background-color: var(--color-bg);
  }

  &__nav {
    min-height: 0;
    overflow: hidden auto;
    scrollbar-width: none;
    width: 100%;
    display: flex;
    flex-direction: column;
    flex: 1;
  }

  &__divider {
    height: 1px;
    background-color: var(--color-border);
    margin: var(--space-2) 0.75rem;
    width: calc(100% - 1.5rem);
  }

  @media (max-width: 768px) {
    display: none;
  }
}
</style>
