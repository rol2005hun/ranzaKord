import type { useStreamStatsStore } from '../stores/useStreamStatsStore';

export type StreamStatus = 'hit' | 'resolved' | 'failed';

export type StreamStatusFilter = StreamStatus | 'all';

export interface UseStreamStats {
  store: ReturnType<typeof useStreamStatsStore>;
  formatNumber: (value: number) => string;
  formatBytes: (bytes?: number) => string;
  formatDuration: (ms: number) => string;
  formatDate: (iso: string) => string;
}

export interface ClientSpeedSummary {
  _id: string;
  count: number;
  avgDurationMs: number;
  minDurationMs: number;
  maxDurationMs: number;
}

export interface StatusCountSummary {
  _id: StreamStatus;
  count: number;
}

export interface StreamLogItem {
  _id: string;
  videoId: string;
  client: string;
  durationMs: number;
  status: StreamStatus;
  isDeciphered: boolean;
  formatsCount: number;
  contentLength?: number;
  errorMessage?: string;
  createdAt: string;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface StreamStatsResponse {
  totalCount: number;
  clientAverages: ClientSpeedSummary[];
  statusCounts: StatusCountSummary[];
  recentLogs: StreamLogItem[];
  pagination?: PaginationInfo;
}
