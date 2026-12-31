<script setup lang="ts">
import { useStreamStats } from '@/features/streamStats/composables/useStreamStats';

import type {
  StreamLogItem,
  StreamStatusFilter
} from '@/features/streamStats/types/streamStats.types';

const statusFilters: StreamStatusFilter[] = ['all', 'hit', 'resolved', 'failed'];

const { store, formatNumber, formatBytes, formatDuration, formatDate } = useStreamStats();
const toast = useToast();
const { t } = useI18n({ useScope: 'global' });

const isConfirmOpen = ref(false);

const figures = computed(() => [
  { key: 'totalRequests', value: formatNumber(store.totalRequests) },
  { key: 'cacheHitRate', value: `${store.cacheHitRate}%` },
  { key: 'avgResolutionTime', value: formatDuration(store.avgResolutionTime) },
  { key: 'fastestClient', value: store.fastestClient ?? '–' }
]);

const slowestAverage = computed(() =>
  Math.max(1, ...(store.data?.clientAverages ?? []).map((client) => client.avgDurationMs))
);

const filterOptions = computed(() =>
  statusFilters.map((value) => ({
    value,
    label: t(value === 'all' ? 'streamStats.logs.all' : `streamStats.status.${value}`)
  }))
);

const range = computed(() => {
  const { page, limit, total } = store.pagination;
  return {
    from: formatNumber(total === 0 ? 0 : (page - 1) * limit + 1),
    to: formatNumber(Math.min(page * limit, total)),
    total: formatNumber(total)
  };
});

function getClientName(log: StreamLogItem): string {
  return log.status === 'hit' ? '–' : log.client;
}

function selectStatus(value: string | number): void {
  const status = statusFilters.find((item) => item === value);
  if (status) store.setStatus(status);
}

async function clearAll(): Promise<void> {
  const isCleared = await store.clearStats();
  isConfirmOpen.value = false;
  if (isCleared) toast.success(t('streamStats.toast.clearedSuccess'));
  else toast.danger(t('streamStats.toast.clearError'));
}

onMounted(() => store.fetchStats());
</script>

<template>
  <div class="stream-stats">
    <header class="stream-stats__header">
      <h1 class="stream-stats__title">{{ $t('streamStats.title') }}</h1>
      <div class="stream-stats__actions">
        <AppButton variant="secondary" :loading="store.isLoading" @click="store.fetchStats()">
          <AppIcon name="ph:arrows-clockwise" />
          {{ $t('streamStats.actions.refresh') }}
        </AppButton>
        <AppButton variant="ghost" @click="isConfirmOpen = true">
          <AppIcon name="ph:trash" />
          {{ $t('streamStats.actions.clearData') }}
        </AppButton>
      </div>
    </header>

    <p v-if="store.error" class="stream-stats__error" role="alert">
      {{ $t('streamStats.toast.loadError') }}
    </p>

    <div v-if="!store.data && !store.error" aria-hidden="true">
      <div class="stream-stats__figures">
        <div v-for="figure in figures" :key="figure.key">
          <AppSkeleton width="96px" height="44px" border-radius="var(--radius-md)" />
          <div class="stream-stats__figure-label">{{ $t(`streamStats.kpi.${figure.key}`) }}</div>
        </div>
      </div>
      <div class="stream-stats__skeleton">
        <AppSkeleton
          v-for="row in 8"
          :key="row"
          width="100%"
          height="36px"
          border-radius="var(--radius-md)" />
      </div>
    </div>

    <template v-else-if="store.data">
      <dl class="stream-stats__figures">
        <div v-for="figure in figures" :key="figure.key" class="stream-stats__figure">
          <dt class="stream-stats__figure-label">{{ $t(`streamStats.kpi.${figure.key}`) }}</dt>
          <dd class="stream-stats__figure-value">{{ figure.value }}</dd>
        </div>
      </dl>

      <section v-if="store.data.clientAverages.length > 0">
        <h2 class="stream-stats__subtitle">{{ $t('streamStats.clients.title') }}</h2>
        <ul class="stream-stats__clients">
          <li
            v-for="client in store.data.clientAverages"
            :key="client._id"
            class="stream-stats__client">
            <div class="stream-stats__client-info">
              <div class="stream-stats__name">{{ client._id }}</div>
              <div class="stream-stats__detail">
                {{ $t('streamStats.clients.songs', { count: formatNumber(client.count) }) }}
              </div>
            </div>
            <div class="stream-stats__bar">
              <div
                class="stream-stats__bar-fill"
                :style="{ width: `${(client.avgDurationMs / slowestAverage) * 100}%` }" />
            </div>
            <div class="stream-stats__client-speed">
              <div class="stream-stats__name">{{ formatDuration(client.avgDurationMs) }}</div>
              <div class="stream-stats__detail">
                {{ formatNumber(client.minDurationMs) }}–{{ formatNumber(client.maxDurationMs) }}
              </div>
            </div>
          </li>
        </ul>
      </section>

      <section>
        <div class="stream-stats__section-header">
          <h2 class="stream-stats__subtitle">{{ $t('streamStats.logs.title') }}</h2>
          <AppSelect
            :model-value="store.statusFilter"
            :options="filterOptions"
            @update:model-value="selectStatus" />
        </div>

        <p v-if="store.data.recentLogs.length === 0" class="stream-stats__empty">
          {{ $t('streamStats.empty') }}
        </p>
        <table v-else class="stream-stats__table">
          <thead>
            <tr>
              <th scope="col">{{ $t('streamStats.logs.time') }}</th>
              <th scope="col">{{ $t('streamStats.logs.videoId') }}</th>
              <th scope="col">{{ $t('streamStats.logs.client') }}</th>
              <th scope="col">{{ $t('streamStats.logs.status') }}</th>
              <th scope="col" class="stream-stats__number">
                {{ $t('streamStats.logs.duration') }}
              </th>
              <th scope="col" class="stream-stats__number">{{ $t('streamStats.logs.size') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in store.data.recentLogs" :key="log._id" class="stream-stats__log">
              <td class="stream-stats__time">{{ formatDate(log.createdAt) }}</td>
              <td class="stream-stats__video">{{ log.videoId }}</td>
              <td class="stream-stats__log-client">{{ getClientName(log) }}</td>
              <td
                class="stream-stats__status"
                :class="{ 'stream-stats__status--failed': log.status === 'failed' }">
                {{ $t(`streamStats.status.${log.status}`) }}
              </td>
              <td class="stream-stats__number stream-stats__duration">
                {{ formatDuration(log.durationMs) }}
              </td>
              <td class="stream-stats__number stream-stats__size">
                {{ formatBytes(log.contentLength) }}
              </td>
            </tr>
          </tbody>
        </table>

        <nav class="stream-stats__pagination" :aria-label="$t('streamStats.logs.title')">
          <span>{{ $t('streamStats.pagination.showing', range) }}</span>
          <div class="stream-stats__pages">
            <button
              type="button"
              class="stream-stats__page"
              :aria-label="$t('streamStats.pagination.prev')"
              :disabled="store.pagination.page <= 1"
              @click="store.setPage(store.pagination.page - 1)">
              <AppIcon name="ph:caret-left" />
            </button>
            <button
              type="button"
              class="stream-stats__page"
              :aria-label="$t('streamStats.pagination.next')"
              :disabled="store.pagination.page >= store.pagination.totalPages"
              @click="store.setPage(store.pagination.page + 1)">
              <AppIcon name="ph:caret-right" />
            </button>
          </div>
        </nav>
      </section>
    </template>

    <AppConfirmModal
      v-model="isConfirmOpen"
      :title="$t('streamStats.actions.clearTitle')"
      :text="$t('streamStats.actions.clearConfirm')"
      :confirm-label="$t('streamStats.actions.clearData')"
      :loading="store.isClearing"
      @confirm="clearAll" />
  </div>
</template>

<style scoped lang="scss">
.stream-stats {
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

  padding: var(--page-padding);
  font-variant-numeric: tabular-nums;

  &__header,
  &__section-header,
  &__pagination {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3) var(--space-4);
  }

  &__title {
    font-size: var(--text-page);
    line-height: 1.1;
  }

  &__actions,
  &__pages {
    display: flex;
    gap: var(--space-1);
  }

  &__error {
    margin: var(--space-6) 0 0;
    color: color-mix(in srgb, var(--color-danger) 60%, var(--color-text-primary));
  }

  &__figures {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-5) var(--space-4);
    margin: var(--space-6) 0 0;
  }

  &__figure {
    display: flex;
    flex-direction: column-reverse;
    justify-content: flex-end;
  }

  &__figure-value {
    margin: 0;
    overflow-wrap: anywhere;
    font-family: var(--font-heading);
    font-size: clamp(1.625rem, 4.4cqi, 2.625rem);
    font-weight: var(--font-weight-heading);
    letter-spacing: var(--heading-spacing);
    line-height: 1.15;
  }

  &__figure-label,
  &__empty {
    color: var(--color-text-secondary);
  }

  &__skeleton {
    display: grid;
    gap: var(--space-3);
    margin-top: var(--space-10);
  }

  &__subtitle {
    margin: var(--space-10) 0 var(--space-3);
    font-size: var(--text-section);
  }

  &__section-header {
    margin-top: var(--space-8);
    margin-bottom: var(--space-2);
  }

  &__section-header &__subtitle {
    margin: 0;
  }

  &__clients {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__client {
    display: grid;
    grid-template-columns: 130px minmax(0, 1fr) 110px;
    align-items: center;
    gap: var(--space-4);
    padding: 9px 0;
  }

  &__client-info {
    overflow-wrap: anywhere;
  }

  &__client-speed {
    text-align: right;
  }

  &__name {
    font-weight: var(--font-weight-medium);
  }

  &__detail,
  &__pagination {
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }

  &__bar {
    height: 10px;
    overflow: hidden;
    border-radius: var(--radius-sm);
    background: var(--color-surface-hover);
  }

  &__bar-fill {
    height: 100%;
    border-radius: inherit;
    background: var(--color-primary);
  }

  &__table {
    width: 100%;
    border-collapse: collapse;

    th {
      padding: var(--space-3);
      border-bottom: 1px solid var(--color-border);
      color: var(--color-text-secondary);
      font-size: var(--text-sm);
      font-weight: var(--font-weight-medium);
      text-align: left;
    }

    td {
      padding: 6px var(--space-3);
      border-bottom: 1px solid var(--color-border);
    }

    .stream-stats__number {
      text-align: right;
      white-space: nowrap;
    }
  }

  &__time,
  &__size {
    color: var(--color-text-secondary);
  }

  &__video {
    font-family: ui-monospace, Consolas, monospace;
    font-size: var(--text-sm);
  }

  &__status--failed {
    color: color-mix(in srgb, var(--color-danger) 60%, var(--color-text-primary));
    font-weight: var(--font-weight-semibold);
  }

  &__pagination {
    margin-top: var(--space-4);
  }

  &__page {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: var(--radius-control);
    background: none;
    color: var(--color-text-primary);
    font-size: 1.125rem;
    cursor: pointer;

    &:hover:not(:disabled) {
      background: var(--color-surface-hover);
    }

    &:disabled {
      opacity: 0.35;
      cursor: default;
    }
  }

  @container page (max-width: 640px) {
    &__figures {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    &__client {
      grid-template-columns: 120px minmax(0, 1fr) 96px;
      gap: var(--space-3);
    }

    &__table,
    &__table tbody {
      display: block;
    }

    &__table thead {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }

    &__log {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 2px var(--space-4);
      padding: var(--space-3) 0;
      border-bottom: 1px solid var(--color-border);
    }

    &__table td {
      padding: 0;
      border: 0;
    }

    &__status {
      grid-area: 1 / 1;
      font-weight: var(--font-weight-medium);
    }

    &__duration {
      grid-area: 1 / 2;
    }

    &__time {
      grid-area: 2 / 1;
      font-size: var(--text-sm);
    }

    &__log-client {
      grid-area: 2 / 2;
      color: var(--color-text-secondary);
      font-size: var(--text-sm);
      text-align: right;
    }

    &__video,
    &__size {
      display: none;
    }
  }
}
</style>
