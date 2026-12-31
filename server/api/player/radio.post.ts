import { ListenEventModel } from '../../models/ListenEvent';
import { TrackStatModel } from '../../models/TrackStat';
import { normalizeArtist } from '../../utils/newReleases';
import { parseRadioRequest, rankRadioTracks } from '../../utils/radioRanking';
import { getRelatedTracks } from '../../utils/relatedTracks';

import type { ServerSession } from '../../types/auth.server.types';
import type { ArtistListen } from '../../types/newReleases.types';
import type { RadioTaste } from '../../types/radio.types';
import type { SearchResult } from '../../../app/features/search/types/search.types';

const TASTE_WINDOW_MS = 180 * 24 * 60 * 60 * 1000;
const MAX_TRACKS = 10;

export default defineEventHandler(async (event): Promise<SearchResult[]> => {
  const { t } = useServerTranslation(event);
  const session = await useAppSession(event);
  const { user } = session.data as Partial<ServerSession>;
  if (!user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }
  const request = parseRadioRequest(await readBody<unknown>(event));
  if (!request) {
    throw createError({ statusCode: 400, message: t('player.errors.invalidPayload') });
  }

  const pools = await Promise.all(
    request.seedIds.map((videoId) => getRelatedTracks(videoId).catch(() => []))
  );
  const trackIds = pools.flat().map(({ id }) => id);
  const [listens, stats] = await Promise.all([
    ListenEventModel.aggregate<ArtistListen>([
      {
        $match: {
          userId: user.sub,
          counted: true,
          createdAt: { $gte: new Date(Date.now() - TASTE_WINDOW_MS) }
        }
      },
      { $group: { _id: '$artist', plays: { $sum: 1 } } },
      { $project: { _id: 0, artist: '$_id', plays: 1 } }
    ]),
    TrackStatModel.find({ userId: user.sub, trackId: { $in: trackIds } })
      .select('trackId playCount skipCount')
      .lean()
  ]);

  const artistPlays = new Map<string, number>();
  for (const { artist, plays } of listens) {
    const name = normalizeArtist(artist);
    artistPlays.set(name, (artistPlays.get(name) ?? 0) + plays);
  }
  const taste: RadioTaste = {
    artistPlays,
    tracks: new Map(
      stats.map(({ trackId, playCount, skipCount }) => [trackId, { playCount, skipCount }])
    ),
    skippedArtists: request.skippedArtists
  };
  return rankRadioTracks(pools, taste, [...request.excludeIds, ...request.seedIds], MAX_TRACKS);
});
