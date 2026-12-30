<script setup lang="ts">
import changelogData from '@/data/changelog.json';
import roadmapData from '@/data/roadmap.json';

const VISIBLE_RELEASES = 3;

const { t, locale } = useI18n({ useScope: 'global' });
const version = useRuntimeConfig().public.appVersion;

const areAllReleasesVisible = ref(false);

const language = computed(() => (locale.value === 'hu' ? 'hu' : 'en'));
const releases = computed(() =>
  areAllReleasesVisible.value ? changelogData : changelogData.slice(0, VISIBLE_RELEASES)
);
const shortcuts = computed(() => [
  { id: 'playPause', keys: ['Ctrl', 'Alt', t('settings.info.keys.space')] },
  { id: 'next', keys: ['Ctrl', 'Alt', '→'] },
  { id: 'prev', keys: ['Ctrl', 'Alt', '←'] }
]);

function formatDate(date: string): string {
  const isThisYear = new Date(date).getFullYear() === new Date().getFullYear();
  return new Date(date).toLocaleDateString(locale.value, {
    year: isThisYear ? undefined : 'numeric',
    month: 'short',
    day: 'numeric'
  });
}
</script>

<template>
  <div class="info-settings">
    <AppSettingsSection
      :title="$t('settings.info.shortcutsTitle')"
      :description="$t('settings.info.shortcutsNote')">
      <AppSettingsItem
        v-for="shortcut in shortcuts"
        :key="shortcut.id"
        :title="$t(`settings.info.shortcuts.${shortcut.id}`)">
        <span class="info-settings__keys">
          <kbd v-for="key in shortcut.keys" :key="key" class="info-settings__key">{{ key }}</kbd>
        </span>
      </AppSettingsItem>
    </AppSettingsSection>

    <AppSettingsSection :title="$t('settings.info.changelogTitle')">
      <div v-for="release in releases" :key="release.version" class="info-settings__release">
        <div>
          <div class="info-settings__version">{{ release.version }}</div>
          <div class="info-settings__date">{{ formatDate(release.date) }}</div>
        </div>
        <ul class="info-settings__changes">
          <li v-for="change in release.changes[language]" :key="change">{{ change }}</li>
        </ul>
      </div>
      <AppButton
        v-if="!areAllReleasesVisible"
        variant="secondary"
        @click="areAllReleasesVisible = true">
        {{ $t('settings.info.showAllReleases') }}
      </AppButton>
    </AppSettingsSection>

    <AppSettingsSection :title="$t('settings.info.roadmapTitle')">
      <AppSettingsItem
        v-for="item in roadmapData"
        :key="item.title.en"
        :title="item.title[language]"
        :description="item.description[language]">
        <span
          class="info-settings__status"
          :class="{ 'info-settings__status--critical': item.status === 'critical' }">
          {{ $t(`settings.info.roadmapStatuses.${item.status}`) }}
        </span>
      </AppSettingsItem>
    </AppSettingsSection>

    <p class="info-settings__about">
      {{ $t('core.appName') }} {{ version }}. {{ $t('settings.info.aboutNote') }}
    </p>
  </div>
</template>

<style scoped lang="scss">
.info-settings {
  display: flex;
  flex-direction: column;
  gap: var(--space-10);

  &__keys {
    display: flex;
    gap: var(--space-1);
  }

  &__key {
    display: grid;
    place-items: center;
    min-width: 28px;
    height: 28px;
    padding: 0 var(--space-2);
    box-sizing: border-box;
    border-radius: var(--radius-sm);
    background: var(--color-surface-hover);
    color: var(--color-text-primary);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
  }

  &__release {
    display: grid;
    grid-template-columns: 124px minmax(0, 1fr);
    gap: var(--space-2) var(--space-5);
    padding: var(--space-4) 0;

    & + & {
      border-top: 1px solid var(--color-border);
    }
  }

  &__version {
    font-weight: var(--font-weight-medium);
    overflow-wrap: anywhere;
  }

  &__date {
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }

  &__changes {
    margin: 0;
    padding-left: 18px;
    list-style: disc;
    line-height: 1.65;
  }

  &__status,
  &__about {
    color: var(--color-text-secondary);
  }

  &__status--critical {
    color: color-mix(in srgb, var(--color-danger) 60%, var(--color-text-primary));
  }

  &__about {
    margin: 0;
    line-height: 1.55;
  }

  @container page (max-width: 480px) {
    &__release {
      grid-template-columns: minmax(0, 1fr);
    }
  }
}
</style>
