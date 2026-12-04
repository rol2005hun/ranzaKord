import { TrackStatModel } from '../../models/TrackStat';
import { UserModel } from '../../models/User';
import type { ServerSession } from '../../types/auth.server.types';

type ListeningPersona = 'explorer' | 'loyalist' | 'marathon' | 'skipper' | 'connoisseur';

interface CommunityUserAggregate {
  _id: string;
  totalListenSeconds: number;
  totalPlays: number;
}

interface UserSummaryDoc {
  sub: string;
  name: string;
  picture?: string;
  isPublicProfile?: boolean;
}

function resolvePersona(
  totalListenSeconds: number,
  totalPlays: number,
  uniqueArtists: number,
  uniqueTracks: number,
  loyaltyRate: number
): ListeningPersona {
  if (totalListenSeconds >= 3600 * 50) return 'marathon';
  if (loyaltyRate < 55 && totalPlays >= 10) return 'skipper';
  if (uniqueArtists >= 25) return 'explorer';
  if (uniqueTracks > 0 && totalPlays / uniqueTracks >= 4) return 'loyalist';
  return 'connoisseur';
}

export default defineEventHandler(async (event) => {
  const session = await useAppSession(event);
  const sessionData = session.data as Partial<ServerSession>;

  const { t } = useServerTranslation(event);

  if (!sessionData.user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }

  const now = new Date();
  const isJanuary = now.getMonth() === 0;
  const rawRoles = sessionData.user.roles;
  const roles = Array.isArray(rawRoles)
    ? rawRoles.map((r: string) => r.toLowerCase())
    : typeof rawRoles === 'string'
      ? [rawRoles.toLowerCase()]
      : [];
  const isDev = roles.some((r: string) =>
    ['developer', 'dev', 'admin', 'ranzakreator'].includes(r)
  );

  if (!isJanuary && !isDev) {
    throw createError({ statusCode: 403, message: t('core.errors.unauthorized') });
  }

  const userId = sessionData.user.sub;
  const targetYear = isJanuary ? now.getFullYear() - 1 : now.getFullYear();
  const yearStart = new Date(targetYear, 0, 1, 0, 0, 0, 0);
  const yearEnd = new Date(targetYear, 11, 31, 23, 59, 59, 999);
  const yearRangeFilter = { lastPlayedAt: { $gte: yearStart, $lte: yearEnd } };
  const matchFilter = { userId, ...yearRangeFilter };

  const [topTracks, totalStats, allStats, communityUsers] = await Promise.all([
    TrackStatModel.aggregate([
      { $match: matchFilter },
      { $sort: { playCount: -1 } },
      { $limit: 20 },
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
          trackId: 1,
          playCount: 1,
          title: '$trackDetails.title',
          artist: '$trackDetails.artist',
          thumbnailUrl: '$trackDetails.thumbnailUrl',
          durationSeconds: '$trackDetails.durationSeconds'
        }
      }
    ]),
    TrackStatModel.aggregate([
      { $match: matchFilter },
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
        $group: {
          _id: null,
          totalListenSeconds: {
            $sum: {
              $multiply: ['$trackDetails.durationSeconds', { $divide: ['$totalListening', 100] }]
            }
          },
          totalPlays: { $sum: '$playCount' },
          totalSkips: { $sum: '$skipCount' },
          uniqueTracks: { $sum: 1 }
        }
      }
    ]),
    TrackStatModel.aggregate([
      { $match: matchFilter },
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
          artist: '$trackDetails.artist',
          playCount: 1,
          lastPlayedAt: 1
        }
      }
    ]),
    TrackStatModel.aggregate<CommunityUserAggregate>([
      { $match: yearRangeFilter },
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
        $group: {
          _id: '$userId',
          totalListenSeconds: {
            $sum: {
              $multiply: ['$trackDetails.durationSeconds', { $divide: ['$totalListening', 100] }]
            }
          },
          totalPlays: { $sum: '$playCount' }
        }
      },
      { $sort: { totalListenSeconds: -1 } }
    ])
  ]);

  const artistMap = new Map<string, number>();
  const monthCounts = new Array<number>(12).fill(0);

  for (const stat of allStats) {
    if (stat.lastPlayedAt) {
      const monthIdx = new Date(stat.lastPlayedAt).getMonth();
      if (monthIdx >= 0 && monthIdx < 12) {
        monthCounts[monthIdx] = (monthCounts[monthIdx] ?? 0) + (stat.playCount || 1);
      }
    }

    if (!stat.artist) continue;
    const separatorRe = /,\s*|\s+feat\.\s+|\s+ft\.\s+|\s+&\s+/i;
    const artists = stat.artist
      .split(separatorRe)
      .map((s: string) => s.trim())
      .filter(Boolean);

    for (const a of artists) {
      artistMap.set(a, (artistMap.get(a) || 0) + stat.playCount);
    }
  }

  let peakMonth: number | null = null;
  let peakMonthCount = 0;
  monthCounts.forEach((count, idx) => {
    if (count > peakMonthCount) {
      peakMonthCount = count;
      peakMonth = idx;
    }
  });

  const topArtists = Array.from(artistMap.entries())
    .map(([name, playCount]) => ({ name, playCount }))
    .sort((a, b) => b.playCount - a.playCount)
    .slice(0, 20);

  const summary = totalStats[0];
  const totalListenSeconds = Math.round(summary?.totalListenSeconds ?? 0);
  const totalPlays = summary?.totalPlays ?? 0;
  const totalSkips = summary?.totalSkips ?? 0;
  const uniqueTracks = summary?.uniqueTracks ?? 0;
  const uniqueArtists = artistMap.size;
  const loyaltyRate =
    totalPlays + totalSkips > 0 ? Math.round((totalPlays / (totalPlays + totalSkips)) * 100) : 100;

  const persona = resolvePersona(
    totalListenSeconds,
    totalPlays,
    uniqueArtists,
    uniqueTracks,
    loyaltyRate
  );

  const totalUsers = communityUsers.length;
  const userRankIdx = communityUsers.findIndex((u) => u._id === userId);
  const rank = userRankIdx >= 0 ? userRankIdx + 1 : totalUsers > 0 ? totalUsers + 1 : 1;
  const topPercentile =
    totalUsers > 0 ? Math.max(1, Math.min(100, Math.ceil((rank / totalUsers) * 100))) : 100;
  const averageListenSeconds =
    totalUsers > 0
      ? Math.round(communityUsers.reduce((acc, u) => acc + u.totalListenSeconds, 0) / totalUsers)
      : 0;

  const topCommunitySlice = communityUsers.slice(0, 5);
  const topUserIds = topCommunitySlice.map((u) => u._id);
  const userDocs =
    topUserIds.length > 0
      ? await UserModel.find({ sub: { $in: topUserIds } })
          .select('sub name picture isPublicProfile')
          .lean<UserSummaryDoc[]>()
      : [];
  const userMap = new Map<string, UserSummaryDoc>(userDocs.map((u) => [u.sub, u]));

  const leaderboard = topCommunitySlice.map((entry, idx) => {
    const isCurrentUser = entry._id === userId;
    const doc = userMap.get(entry._id);
    const canReveal = isCurrentUser || doc?.isPublicProfile !== false;

    return {
      rank: idx + 1,
      userId: canReveal ? entry._id : `hidden-${idx + 1}`,
      name: canReveal && doc?.name ? doc.name : `Listener #${idx + 1}`,
      picture: canReveal && doc?.picture ? doc.picture : '',
      totalListenSeconds: Math.round(entry.totalListenSeconds),
      totalPlays: entry.totalPlays,
      isCurrentUser
    };
  });

  return {
    year: targetYear,
    topTracks,
    topArtists,
    totalListenSeconds,
    overview: {
      totalPlays,
      uniqueTracks,
      uniqueArtists,
      totalSkips,
      loyaltyRate,
      peakMonth,
      persona
    },
    community: {
      rank,
      totalUsers,
      topPercentile,
      averageListenSeconds,
      leaderboard
    }
  };
});
