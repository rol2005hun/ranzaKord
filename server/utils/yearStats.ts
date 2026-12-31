import { getAppYearStart } from '#shared/utils/appDate';

import { ListenEventModel } from '../models/ListenEvent';
import { TrackStatModel } from '../models/TrackStat';
import { excludeLaterListening } from './listenHistory';

import type { ListenTotals, YearTrackStat } from '../types/listenHistory.types';

export async function getYearTrackStats(year: number, userId?: string): Promise<YearTrackStat[]> {
  const yearStart = getAppYearStart(year);
  const nextYearStart = getAppYearStart(year + 1);
  const userFilter = userId ? { userId } : {};

  const [stats, laterTotals] = await Promise.all([
    TrackStatModel.aggregate<YearTrackStat>([
      {
        $match: {
          ...userFilter,
          lastPlayedAt: { $gte: yearStart },
          createdAt: { $lt: nextYearStart }
        }
      },
      {
        $lookup: {
          from: 'tracks',
          localField: 'trackId',
          foreignField: 'trackId',
          as: 'trackDetails'
        }
      },
      { $unwind: '$trackDetails' },
      {
        $project: {
          _id: 0,
          userId: 1,
          trackId: 1,
          playCount: 1,
          totalListening: 1,
          skipCount: 1,
          lastPlayedAt: 1,
          createdAt: 1,
          title: '$trackDetails.title',
          artist: '$trackDetails.artist',
          thumbnailUrl: '$trackDetails.thumbnailUrl',
          durationSeconds: '$trackDetails.durationSeconds'
        }
      }
    ]),
    ListenEventModel.aggregate<ListenTotals>([
      { $match: { ...userFilter, year: { $gt: year } } },
      {
        $group: {
          _id: { userId: '$userId', trackId: '$trackId' },
          playCount: { $sum: { $cond: ['$counted', 1, 0] } },
          skipCount: { $sum: { $cond: ['$skipped', 1, 0] } },
          totalListening: {
            $sum: {
              $cond: [
                { $gt: ['$durationSeconds', 0] },
                {
                  $min: [
                    100,
                    {
                      $round: [
                        {
                          $multiply: [{ $divide: ['$listeningSeconds', '$durationSeconds'] }, 100]
                        },
                        0
                      ]
                    }
                  ]
                },
                0
              ]
            }
          }
        }
      },
      {
        $project: {
          _id: 0,
          userId: '$_id.userId',
          trackId: '$_id.trackId',
          playCount: 1,
          skipCount: 1,
          totalListening: 1
        }
      }
    ])
  ]);

  return excludeLaterListening(stats, laterTotals);
}
