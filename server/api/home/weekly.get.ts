import { getAppDate } from '#shared/utils/appDate';

import { ListenEventModel } from '../../models/ListenEvent';
import { TrackModel } from '../../models/Track';
import {
  getLastWeek,
  getPreviousWeek,
  pickDiscovery,
  pickTopTrack,
  rankArtists,
  sumSeconds
} from '../../utils/weeklyRecap';

import type { ServerSession } from '../../types/auth.server.types';
import type { WeekListen, WeekRange } from '../../types/weeklyRecap.types';
import type { WeeklyRecap } from '../../../app/features/home/types/home.types';

const MIN_PLAYS = 10;

function getWeekListens(userId: string, { from, to }: WeekRange): Promise<WeekListen[]> {
  return ListenEventModel.aggregate<WeekListen>([
    { $match: { userId, dateKey: { $gte: from, $lte: to } } },
    {
      $group: {
        _id: '$trackId',
        artist: { $first: '$artist' },
        seconds: { $sum: '$listeningSeconds' },
        plays: { $sum: { $cond: ['$counted', 1, 0] } }
      }
    },
    { $project: { _id: 0, trackId: '$_id', artist: 1, seconds: 1, plays: 1 } }
  ]);
}

export default defineEventHandler(async (event): Promise<WeeklyRecap | null> => {
  const { t } = useServerTranslation(event);
  const session = await useAppSession(event);
  const { user } = session.data as Partial<ServerSession>;
  if (!user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }

  const { dateKey, dayOfWeek } = getAppDate();
  const week = getLastWeek(dateKey, dayOfWeek);
  const listens = await getWeekListens(user.sub, week);
  const plays = listens.reduce((total, listen) => total + listen.plays, 0);
  if (plays < MIN_PLAYS) return null;

  const topTrack = pickTopTrack(listens);
  const [previousListens, knownArtists, track] = await Promise.all([
    getWeekListens(user.sub, getPreviousWeek(week)),
    ListenEventModel.distinct('artist', {
      userId: user.sub,
      counted: true,
      dateKey: { $lt: week.from }
    }),
    topTrack
      ? TrackModel.findOne({ trackId: topTrack.trackId })
          .select('trackId title artist thumbnailUrl durationSeconds')
          .lean()
      : null
  ]);
  const artists = rankArtists(listens);

  return {
    week: week.from,
    seconds: sumSeconds(listens),
    previousSeconds: sumSeconds(previousListens),
    plays,
    topArtist: artists[0] ?? null,
    discovery: pickDiscovery(artists, knownArtists),
    topTrack:
      topTrack && track
        ? {
            id: track.trackId,
            type: 'song',
            title: track.title,
            artist: track.artist,
            thumbnailUrl: track.thumbnailUrl,
            durationSeconds: track.durationSeconds,
            playCount: topTrack.plays
          }
        : null
  };
});
