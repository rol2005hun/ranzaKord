import { ListenEventModel, type IListenEvent } from '../../models/ListenEvent';
import { TrackModel } from '../../models/Track';
import { TrackStatModel } from '../../models/TrackStat';
import { UserModel } from '../../models/User';
import { getTrackedSince } from '../../utils/listenHistory';

import type { ServerSession } from '../../types/auth.server.types';

type ListeningPersona = 'explorer' | 'loyalist' | 'marathon' | 'skipper' | 'connoisseur';
type TimeOfDayPersona = 'nightOwl' | 'morningBird' | 'afternoonGroover' | 'eveningChiller';
type SeasonKey = 'winter' | 'spring' | 'summer' | 'autumn';

interface CommunityUserAggregate {
  _id: string;
  totalListenSeconds: number;
  totalPlays: number;
}

interface CommunityArtistAggregate {
  userId: string;
  artist: string;
  playCount: number;
}

interface UserSummaryDoc {
  sub: string;
  name: string;
  picture?: string;
  isPublicProfile?: boolean;
}

interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  picture: string;
  totalListenSeconds: number;
  totalPlays: number;
  isCurrentUser: boolean;
}

interface TopTrackDoc {
  trackId: string;
  playCount: number;
  title: string;
  artist: string;
  thumbnailUrl?: string;
  durationSeconds: number;
}

interface SeasonBucket {
  plays: number;
  listenSeconds: number;
  artists: Map<string, number>;
}

interface CachedCommunityStats {
  expiresAt: number;
  communityUsers: CommunityUserAggregate[];
  userArtistMaps: Map<string, Map<string, number>>;
}

const COMMUNITY_CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_COMMUNITY_CACHE_YEARS = 5;
const LEADERBOARD_SIZE = 5;
const communityStatsCache = new Map<number, CachedCommunityStats>();
const communityStatsInFlight = new Map<number, Promise<CachedCommunityStats>>();

async function getCommunityYearStats(
  targetYear: number,
  yearRangeFilter: { lastPlayedAt: { $gte: Date; $lte: Date } }
): Promise<CachedCommunityStats> {
  const cached = communityStatsCache.get(targetYear);
  if (cached && Date.now() < cached.expiresAt) {
    return cached;
  }

  const existingPromise = communityStatsInFlight.get(targetYear);
  if (existingPromise) {
    return existingPromise;
  }

  const fetchPromise = (async (): Promise<CachedCommunityStats> => {
    const [communityUsers, communityArtistsRaw] = await Promise.all([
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
      ]),
      TrackStatModel.aggregate<CommunityArtistAggregate>([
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
          $project: {
            userId: 1,
            artist: '$trackDetails.artist',
            playCount: 1
          }
        }
      ])
    ]);

    const userArtistMaps = new Map<string, Map<string, number>>();
    for (const row of communityArtistsRaw) {
      if (!row.userId || !row.artist) continue;
      let map = userArtistMaps.get(row.userId);
      if (!map) {
        map = new Map<string, number>();
        userArtistMaps.set(row.userId, map);
      }
      for (const a of splitArtists(row.artist)) {
        map.set(a, (map.get(a) || 0) + (row.playCount || 0));
      }
    }

    const entry: CachedCommunityStats = {
      expiresAt: Date.now() + COMMUNITY_CACHE_TTL_MS,
      communityUsers,
      userArtistMaps
    };

    if (
      !communityStatsCache.has(targetYear) &&
      communityStatsCache.size >= MAX_COMMUNITY_CACHE_YEARS
    ) {
      const oldestKey = communityStatsCache.keys().next().value;
      if (oldestKey !== undefined) {
        communityStatsCache.delete(oldestKey);
      }
    }
    communityStatsCache.set(targetYear, entry);
    return entry;
  })().finally(() => {
    communityStatsInFlight.delete(targetYear);
  });

  communityStatsInFlight.set(targetYear, fetchPromise);
  return fetchPromise;
}

const ARTIST_SEPARATOR_RE = /,\s*|\s+feat\.\s+|\s+ft\.\s+|\s+&\s+/i;

function splitArtists(artistRaw?: string): string[] {
  if (!artistRaw) return [];
  return artistRaw
    .split(ARTIST_SEPARATOR_RE)
    .map((s) => s.trim())
    .filter(Boolean);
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

function resolveTimeOfDayPersona(hour: number | null): TimeOfDayPersona | null {
  if (hour === null) return null;
  if (hour >= 22 || hour <= 4) return 'nightOwl';
  if (hour >= 5 && hour <= 11) return 'morningBird';
  if (hour >= 12 && hour <= 17) return 'afternoonGroover';
  return 'eveningChiller';
}

function getSeasonForMonth(month: number): SeasonKey {
  if (month === 11 || month === 0 || month === 1) return 'winter';
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 7) return 'summer';
  return 'autumn';
}

function computeLongestStreak(dateKeys: Iterable<string>): number {
  const sorted = Array.from(new Set(dateKeys)).sort();
  if (sorted.length === 0) return 0;

  let maxStreak = 1;
  let currentStreak = 1;

  for (let i = 1; i < sorted.length; i++) {
    const prevParts = sorted[i - 1]?.split('-').map(Number);
    const currParts = sorted[i]?.split('-').map(Number);
    if (!prevParts || !currParts || prevParts.length !== 3 || currParts.length !== 3) continue;

    const prevTime = Date.UTC(prevParts[0]!, prevParts[1]! - 1, prevParts[2]!);
    const currTime = Date.UTC(currParts[0]!, currParts[1]! - 1, currParts[2]!);
    const diffDays = Math.round((currTime - prevTime) / 86400000);

    if (diffDays === 1) {
      currentStreak += 1;
      if (currentStreak > maxStreak) maxStreak = currentStreak;
    } else if (diffDays > 1) {
      currentStreak = 1;
    }
  }

  return maxStreak;
}

function getTopKey(counts: Map<string, number>): string | null {
  let bestKey: string | null = null;
  let bestVal = 0;
  for (const [key, val] of counts.entries()) {
    if (val > bestVal) {
      bestVal = val;
      bestKey = key;
    }
  }
  return bestKey;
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

  const [topTracks, totalStats, allStats, cachedCommunity, userListenEvents] = await Promise.all([
    TrackStatModel.aggregate<TopTrackDoc>([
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
    TrackStatModel.aggregate<{
      totalListenSeconds: number;
      totalPlays: number;
      totalSkips: number;
      uniqueTracks: number;
    }>([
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
          uniqueTracks: { $sum: { $cond: [{ $gt: ['$playCount', 0] }, 1, 0] } }
        }
      }
    ]),
    TrackStatModel.aggregate<{
      artist?: string;
      playCount: number;
      lastPlayedAt?: Date;
      createdAt?: Date;
    }>([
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
          lastPlayedAt: 1,
          createdAt: 1
        }
      }
    ]),
    getCommunityYearStats(targetYear, yearRangeFilter),
    ListenEventModel.find({ userId, year: targetYear })
      .select(
        'trackId artist month dayOfWeek hour dateKey listeningSeconds counted skipped source mode device effects'
      )
      .lean<
        Pick<
          IListenEvent,
          | 'trackId'
          | 'artist'
          | 'month'
          | 'dayOfWeek'
          | 'hour'
          | 'dateKey'
          | 'listeningSeconds'
          | 'counted'
          | 'skipped'
          | 'source'
          | 'mode'
          | 'device'
          | 'effects'
        >[]
      >()
  ]);

  const artistMap = new Map<string, number>();
  const monthCounts = new Array<number>(12).fill(0);
  const seasonOrder: SeasonKey[] = ['winter', 'spring', 'summer', 'autumn'];
  const seasonBuckets = new Map<SeasonKey, SeasonBucket>(
    seasonOrder.map((s) => [s, { plays: 0, listenSeconds: 0, artists: new Map<string, number>() }])
  );

  for (const stat of allStats) {
    if (userListenEvents.length === 0 && stat.lastPlayedAt) {
      const monthIdx = new Date(stat.lastPlayedAt).getMonth();
      if (monthIdx >= 0 && monthIdx < 12) {
        monthCounts[monthIdx] = (monthCounts[monthIdx] ?? 0) + (stat.playCount || 1);
        const season = getSeasonForMonth(monthIdx);
        const bucket = seasonBuckets.get(season)!;
        bucket.plays += stat.playCount || 1;
        for (const a of splitArtists(stat.artist)) {
          bucket.artists.set(a, (bucket.artists.get(a) || 0) + (stat.playCount || 1));
        }
      }
    }

    if (stat.playCount <= 0) continue;
    for (const a of splitArtists(stat.artist)) {
      artistMap.set(a, (artistMap.get(a) || 0) + stat.playCount);
    }
  }

  const activeDateKeys = new Set<string>();
  const hourSeconds = new Array<number>(24).fill(0);
  const monthSeconds = new Array<number>(12).fill(0);
  const dayCounts = new Array<number>(7).fill(0);
  const sourceCounts = new Map<string, number>();
  const modeCounts = new Map<string, number>();
  const deviceCounts = new Map<string, number>();
  const dailyTrackPlays = new Map<string, { trackId: string; dateKey: string; count: number }>();
  let musicVideoSeconds = 0;
  let lyricsSeconds = 0;
  let effectsSeconds = 0;

  for (const ev of userListenEvents) {
    if (ev.counted) {
      activeDateKeys.add(ev.dateKey);
      if (ev.month >= 0 && ev.month < 12) {
        monthCounts[ev.month] = (monthCounts[ev.month] ?? 0) + 1;
      }
      if (ev.dayOfWeek >= 0 && ev.dayOfWeek < 7) {
        dayCounts[ev.dayOfWeek] = (dayCounts[ev.dayOfWeek] ?? 0) + 1;
      }
      const bingeKey = `${ev.dateKey}__${ev.trackId}`;
      const prevBinge = dailyTrackPlays.get(bingeKey);
      dailyTrackPlays.set(bingeKey, {
        trackId: ev.trackId,
        dateKey: ev.dateKey,
        count: (prevBinge?.count ?? 0) + 1
      });
    }

    if (ev.hour >= 0 && ev.hour < 24) {
      hourSeconds[ev.hour] = (hourSeconds[ev.hour] ?? 0) + ev.listeningSeconds;
    }

    if (ev.month >= 0 && ev.month < 12) {
      monthSeconds[ev.month] = (monthSeconds[ev.month] ?? 0) + ev.listeningSeconds;
    }

    const season = getSeasonForMonth(ev.month);
    const bucket = seasonBuckets.get(season)!;
    bucket.listenSeconds += ev.listeningSeconds;
    if (ev.counted) {
      bucket.plays += 1;
      for (const a of splitArtists(ev.artist)) {
        bucket.artists.set(a, (bucket.artists.get(a) || 0) + 1);
      }
    }

    if (ev.source) sourceCounts.set(ev.source, (sourceCounts.get(ev.source) || 0) + 1);
    if (ev.mode) modeCounts.set(ev.mode, (modeCounts.get(ev.mode) || 0) + 1);
    if (ev.device) deviceCounts.set(ev.device, (deviceCounts.get(ev.device) || 0) + 1);

    if (ev.mode === 'musicvideo') musicVideoSeconds += ev.listeningSeconds;
    if (ev.mode === 'lyrics' || ev.mode === 'karaoke') lyricsSeconds += ev.listeningSeconds;
    if (Array.isArray(ev.effects) && ev.effects.length > 0) {
      effectsSeconds += ev.listeningSeconds;
    }
  }

  const trackedSince = getTrackedSince(
    userListenEvents.map((ev) => ev.dateKey),
    allStats.map((stat) => stat.createdAt)
  );

  let peakMonth: number | null = null;
  let peakMonthCount = 0;
  monthCounts.forEach((count, idx) => {
    if (count > peakMonthCount) {
      peakMonthCount = count;
      peakMonth = idx;
    }
  });

  let peakHour: number | null = null;
  let peakHourSec = 0;
  hourSeconds.forEach((sec, idx) => {
    if (sec > peakHourSec) {
      peakHourSec = sec;
      peakHour = idx;
    }
  });

  let peakDayOfWeek: number | null = null;
  let peakDayCount = 0;
  dayCounts.forEach((cnt, idx) => {
    if (cnt > peakDayCount) {
      peakDayCount = cnt;
      peakDayOfWeek = idx;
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

  const seasons = seasonOrder.map((season) => {
    const bucket = seasonBuckets.get(season)!;
    return {
      season,
      topArtist: getTopKey(bucket.artists),
      plays: bucket.plays,
      listenSeconds: Math.round(bucket.listenSeconds)
    };
  });

  const topTrackMap = new Map<string, TopTrackDoc>(topTracks.map((t) => [t.trackId, t]));
  let bestBinge: { trackId: string; dateKey: string; count: number } | null = null;
  for (const entry of dailyTrackPlays.values()) {
    if (entry.count >= 2 && (!bestBinge || entry.count > bestBinge.count)) {
      bestBinge = entry;
    }
  }
  let bingeTrackMeta: { title: string; artist: string } | undefined = bestBinge
    ? topTrackMap.get(bestBinge.trackId)
    : undefined;
  if (bestBinge && !bingeTrackMeta) {
    const fallbackTrack = await TrackModel.findOne({ trackId: bestBinge.trackId })
      .select('title artist')
      .lean<{ title: string; artist: string } | null>();
    if (fallbackTrack) {
      bingeTrackMeta = fallbackTrack;
    }
  }
  const bingeRecord =
    bestBinge && bingeTrackMeta
      ? {
          trackId: bestBinge.trackId,
          title: bingeTrackMeta.title,
          artist: bingeTrackMeta.artist,
          count: bestBinge.count,
          dateKey: bestBinge.dateKey
        }
      : null;

  const communityUsers = cachedCommunity.communityUsers.filter((u) => u._id !== userId);
  if (totalPlays > 0 || totalListenSeconds > 0) {
    communityUsers.push({
      _id: userId,
      totalListenSeconds,
      totalPlays
    });
    communityUsers.sort((a, b) => b.totalListenSeconds - a.totalListenSeconds);
  }

  const totalUsers = communityUsers.length;
  const userRankIdx = communityUsers.findIndex((u) => u._id === userId);
  const rank = userRankIdx >= 0 ? userRankIdx + 1 : totalUsers > 0 ? totalUsers + 1 : 1;
  const topPercentile =
    totalUsers > 0 ? Math.max(1, Math.min(100, Math.ceil((rank / totalUsers) * 100))) : 100;
  const averageListenSeconds =
    totalUsers > 0
      ? Math.round(communityUsers.reduce((acc, u) => acc + u.totalListenSeconds, 0) / totalUsers)
      : 0;

  const userArtistMaps = new Map<string, Map<string, number>>(cachedCommunity.userArtistMaps);
  if (artistMap.size > 0) {
    userArtistMaps.set(userId, artistMap);
  } else {
    userArtistMaps.delete(userId);
  }

  let topArtistPercentile: number | null = null;
  const topArtistName = topArtists[0]?.name;
  if (topArtistName) {
    const artistListenerCounts: { uid: string; count: number }[] = [];
    for (const [uid, aMap] of userArtistMaps.entries()) {
      const cnt = aMap.get(topArtistName) || 0;
      if (cnt > 0) artistListenerCounts.push({ uid, count: cnt });
    }
    if (artistListenerCounts.length > 1) {
      artistListenerCounts.sort((a, b) => b.count - a.count);
      const idx = artistListenerCounts.findIndex((x) => x.uid === userId);
      if (idx >= 0) {
        topArtistPercentile = Math.max(
          1,
          Math.min(100, Math.ceil(((idx + 1) / artistListenerCounts.length) * 100))
        );
      }
    }
  }

  let bestTwin: { userId: string; matchPercent: number; sharedArtists: string[] } | null = null;
  if (artistMap.size > 0) {
    for (const [otherUid, otherMap] of userArtistMaps.entries()) {
      if (otherUid === userId || otherMap.size === 0) continue;

      let intersectionWeight = 0;
      let unionWeight = 0;
      const shared: { name: string; score: number }[] = [];

      const allKeys = new Set<string>([...artistMap.keys(), ...otherMap.keys()]);
      for (const artistKey of allKeys) {
        const w1 = artistMap.get(artistKey) || 0;
        const w2 = otherMap.get(artistKey) || 0;
        intersectionWeight += Math.min(w1, w2);
        unionWeight += Math.max(w1, w2);
        if (w1 > 0 && w2 > 0) {
          shared.push({ name: artistKey, score: w1 + w2 });
        }
      }

      if (unionWeight === 0 || shared.length === 0) continue;
      const matchPercent = Math.round((intersectionWeight / unionWeight) * 100);
      if (matchPercent >= 15 && (!bestTwin || matchPercent > bestTwin.matchPercent)) {
        shared.sort((a, b) => b.score - a.score);
        bestTwin = {
          userId: otherUid,
          matchPercent: Math.min(99, matchPercent),
          sharedArtists: shared.slice(0, 3).map((s) => s.name)
        };
      }
    }
  }

  const neighborsStart = Math.max(
    0,
    Math.min(rank - 1 - Math.floor(LEADERBOARD_SIZE / 2), totalUsers - LEADERBOARD_SIZE)
  );
  const topCommunitySlice = communityUsers.slice(0, LEADERBOARD_SIZE);
  const neighborsSlice = communityUsers.slice(neighborsStart, neighborsStart + LEADERBOARD_SIZE);
  const userIdsToFetch = new Set<string>(
    [...topCommunitySlice, ...neighborsSlice].map((u) => u._id)
  );
  if (bestTwin) userIdsToFetch.add(bestTwin.userId);
  const topUserIds = Array.from(userIdsToFetch);

  const userDocs =
    topUserIds.length > 0
      ? await UserModel.find({ sub: { $in: topUserIds } })
          .select('sub name picture isPublicProfile')
          .lean<UserSummaryDoc[]>()
      : [];
  const userMap = new Map<string, UserSummaryDoc>(userDocs.map((u) => [u.sub, u]));

  function toLeaderboardEntry(entry: CommunityUserAggregate, entryRank: number): LeaderboardEntry {
    const isCurrentUser = entry._id === userId;
    const doc = userMap.get(entry._id);
    const canReveal = isCurrentUser || (doc !== undefined && doc.isPublicProfile !== false);

    return {
      rank: entryRank,
      userId: canReveal ? entry._id : `hidden-${entryRank}`,
      name: canReveal ? (doc?.name ?? '') : '',
      picture: canReveal ? (doc?.picture ?? '') : '',
      totalListenSeconds: Math.round(entry.totalListenSeconds),
      totalPlays: entry.totalPlays,
      isCurrentUser
    };
  }

  const leaderboard = topCommunitySlice.map((entry, idx) => toLeaderboardEntry(entry, idx + 1));
  const neighbors = neighborsSlice.map((entry, idx) =>
    toLeaderboardEntry(entry, neighborsStart + idx + 1)
  );

  const twinDoc = bestTwin ? userMap.get(bestTwin.userId) : undefined;
  const twinPrivate = twinDoc?.isPublicProfile === false;
  const musicTwin = bestTwin
    ? {
        userId: twinPrivate ? 'hidden-twin' : bestTwin.userId,
        name: !twinPrivate && twinDoc?.name ? twinDoc.name : '',
        picture: !twinPrivate && twinDoc?.picture ? twinDoc.picture : '',
        matchPercent: bestTwin.matchPercent,
        sharedArtists: bestTwin.sharedArtists,
        isPrivate: twinPrivate
      }
    : null;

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
      persona,
      rhythm: {
        longestStreakDays: computeLongestStreak(activeDateKeys),
        activeDaysCount: activeDateKeys.size,
        peakHour,
        timeOfDayPersona: resolveTimeOfDayPersona(peakHour),
        peakDayOfWeek,
        hourlyListenSeconds: hourSeconds.map(Math.round),
        monthlyListenSeconds: monthSeconds.map(Math.round),
        trackedSince
      },
      seasons,
      bingeRecord,
      listeningStyle: {
        topSource: getTopKey(sourceCounts),
        topMode: getTopKey(modeCounts),
        topDevice: getTopKey(deviceCounts),
        musicVideoMinutes: Math.round(musicVideoSeconds / 60),
        lyricsMinutes: Math.round(lyricsSeconds / 60),
        effectsMinutes: Math.round(effectsSeconds / 60)
      }
    },
    community: {
      rank,
      totalUsers,
      topPercentile,
      averageListenSeconds,
      leaderboard,
      neighbors,
      topArtistPercentile,
      musicTwin
    }
  };
});
