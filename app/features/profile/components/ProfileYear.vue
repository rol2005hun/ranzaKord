<script setup lang="ts">
const { locale } = useI18n({ useScope: 'global' });
const statsStore = useStatsStore();

const hours = computed(() => Math.round(statsStore.totalListeningSeconds / 3600));
const minutes = computed(() => Math.round(statsStore.totalListeningSeconds / 60));

function formatNumber(value: number): string {
  return value.toLocaleString(locale.value);
}

onMounted(() => {
  void statsStore.fetchStats();
});
</script>

<template>
  <section
    v-if="statsStore.overview.totalPlays > 0"
    class="profile-year"
    :aria-label="$t('profile.yearTitle', { year: statsStore.year })">
    <div>
      <strong class="profile-year__value">{{ formatNumber(hours || minutes) }}</strong>
      {{ $t(hours ? 'profile.hoursLabel' : 'profile.minutesLabel') }}
    </div>
    <div>
      <strong class="profile-year__value">
        {{ formatNumber(statsStore.overview.totalPlays) }}
      </strong>
      {{ $t('profile.playsLabel') }}
    </div>
    <div>
      <strong class="profile-year__value">
        {{ formatNumber(statsStore.overview.uniqueArtists) }}
      </strong>
      {{ $t('profile.artistsLabel') }}
    </div>
    <NuxtLink to="/stats" class="profile-year__link">
      {{ $t('profile.openWrapped') }}
      <AppIcon name="ph:arrow-right" />
    </NuxtLink>
  </section>
</template>

<style scoped lang="scss">
.profile-year {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4) var(--space-10, 2.5rem);
  margin-bottom: var(--space-8);
  padding: var(--space-5) var(--space-6);
  border-radius: var(--radius-lg);
  background: var(--card-surface, var(--color-surface));
  color: var(--color-text-secondary);
  font-size: var(--text-sm);

  &__value {
    display: block;
    color: var(--color-text-primary);
    font-size: 1.75rem;
    font-weight: var(--font-weight-heading);
    font-variant-numeric: tabular-nums;
    letter-spacing: var(--heading-spacing);
    line-height: 1.15;
  }

  &__link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    box-sizing: border-box;
    height: 46px;
    margin-left: auto;
    padding: 0 var(--space-5);
    border-radius: var(--radius-control);
    background: var(--color-surface-raised);
    color: var(--color-text-primary);
    font-size: var(--text-base);
    font-weight: var(--font-weight-semibold);
    text-decoration: none;

    &:hover {
      background: var(--color-surface-hover);
    }
  }
}

@container page (max-width: 560px) {
  .profile-year {
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-4);

    &__value {
      font-size: 1.5rem;
    }

    &__link {
      width: 100%;
      margin: 0;
    }
  }
}
</style>
