import { StreamSpeedStat } from '../models/StreamSpeedStat';

import type { ClientWins } from '../types/stream.server.types';

const REFRESH_INTERVAL_MS = 30 * 60 * 1000;
const RANKING_WINDOW_MS = 2 * 24 * 60 * 60 * 1000;

let winsByClient = new Map<string, number>();
let refreshedAt = 0;

async function refreshRanking(): Promise<void> {
  const rows = await StreamSpeedStat.aggregate<ClientWins>([
    {
      $match: {
        status: 'resolved',
        createdAt: { $gte: new Date(Date.now() - RANKING_WINDOW_MS) }
      }
    },
    { $group: { _id: '$client', wins: { $sum: 1 } } }
  ]);
  winsByClient = new Map(rows.map(({ _id, wins }) => [_id, wins]));
}

export function sortByWins<T extends { client: string }>(
  specs: T[],
  wins: ReadonlyMap<string, number>
): T[] {
  return [...specs].sort((a, b) => (wins.get(b.client) ?? 0) - (wins.get(a.client) ?? 0));
}

export function rankStreamClients<T extends { client: string }>(specs: T[]): T[] {
  if (Date.now() - refreshedAt > REFRESH_INTERVAL_MS) {
    refreshedAt = Date.now();
    refreshRanking().catch(() => {});
  }
  return sortByWins(specs, winsByClient);
}
