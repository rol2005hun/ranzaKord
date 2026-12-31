import { StreamSpeedStat } from '../../models/StreamSpeedStat';
import { assertDeveloperSession } from '../../utils/session';

const STATUSES = ['hit', 'resolved', 'failed'] as const;

export default defineEventHandler(async (event) => {
  await assertDeveloperSession(event);

  const query = getQuery(event);
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(5, Number(query.limit) || 25));
  const skip = (page - 1) * limit;

  const status = STATUSES.find((item) => item === query.status);
  const filter = status ? { status } : {};

  const [totalCount, filteredCount, recentLogs, clientAverages, statusCounts] = await Promise.all([
    StreamSpeedStat.countDocuments(),
    StreamSpeedStat.countDocuments(filter),
    StreamSpeedStat.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    StreamSpeedStat.aggregate([
      { $match: { status: 'resolved' } },
      {
        $group: {
          _id: '$client',
          count: { $sum: 1 },
          avgDurationMs: { $avg: '$durationMs' },
          minDurationMs: { $min: '$durationMs' },
          maxDurationMs: { $max: '$durationMs' }
        }
      },
      {
        $project: {
          count: 1,
          avgDurationMs: { $round: ['$avgDurationMs', 0] },
          minDurationMs: 1,
          maxDurationMs: 1
        }
      },
      { $sort: { avgDurationMs: 1 } }
    ]),
    StreamSpeedStat.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ])
  ]);

  return {
    totalCount,
    clientAverages,
    statusCounts,
    recentLogs,
    pagination: {
      page,
      limit,
      total: filteredCount,
      totalPages: Math.max(1, Math.ceil(filteredCount / limit))
    }
  };
});
