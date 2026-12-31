import { ListenEventModel } from '../../models/ListenEvent';
import { getArtistReleases } from '../../utils/artistReleases';
import { arrangeReleases, mapInBatches, pickTopArtists } from '../../utils/newReleases';

import type { NewRelease, NewReleasesResponse } from '../../../app/features/home/types/home.types';
import type { ServerSession } from '../../types/auth.server.types';
import type { ArtistListen } from '../../types/newReleases.types';

const TASTE_WINDOW_MS = 180 * 24 * 60 * 60 * 1000;
const PARALLEL_ARTISTS = 4;
const MAX_WAIT_MS = 15_000;

export default defineEventHandler(async (event): Promise<NewReleasesResponse> => {
  const { t } = useServerTranslation(event);
  const session = await useAppSession(event);
  const { user } = session.data as Partial<ServerSession>;
  if (!user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }

  const now = Date.now();
  const listens = await ListenEventModel.aggregate<ArtistListen>([
    {
      $match: {
        userId: user.sub,
        counted: true,
        createdAt: { $gte: new Date(now - TASTE_WINDOW_MS) }
      }
    },
    { $group: { _id: '$artist', plays: { $sum: 1 } } },
    { $project: { _id: 0, artist: '$_id', plays: 1 } }
  ]);

  const releases: NewRelease[] = [];
  const work = mapInBatches(pickTopArtists(listens), PARALLEL_ARTISTS, async (artist) => {
    releases.push(...(await getArtistReleases(artist).catch(() => [])));
  }).then(() => true);
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<boolean>((resolve) => {
    timer = setTimeout(resolve, MAX_WAIT_MS, false);
  });
  const isComplete = await Promise.race([work, deadline]);
  clearTimeout(timer);
  return { releases: arrangeReleases(releases, now), isComplete };
});
