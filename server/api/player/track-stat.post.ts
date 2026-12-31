import { getAppDate } from '#shared/utils/appDate';

import { ListenEventModel } from '../../models/ListenEvent';
import { TrackModel } from '../../models/Track';
import { TrackStatModel } from '../../models/TrackStat';
import { limitListening, mergeTrackMetadata, parseTrackStat } from '../../utils/trackStatInput';

import type { ServerSession } from '../../types/auth.server.types';

const MIN_PLAY_SECONDS = 20;

export default defineEventHandler(async (event) => {
  const session = await useAppSession(event);
  const sessionData = session.data as Partial<ServerSession>;

  const { t } = useServerTranslation(event);

  if (!sessionData.user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }

  const input = parseTrackStat(await readBody<unknown>(event));
  if (!input) {
    throw createError({ statusCode: 400, message: t('player.errors.invalidPayload') });
  }

  const userId = sessionData.user.sub;
  const { trackId, skipped, source, mode, device, effects } = input;
  const listeningSeconds = limitListening(userId, input.listeningSeconds);
  const counted = listeningSeconds >= MIN_PLAY_SECONDS;

  const storedTrack = await TrackModel.findOne({ trackId })
    .select('title artist thumbnailUrl durationSeconds')
    .lean();
  const metadata = mergeTrackMetadata(storedTrack, input);
  const { artist, durationSeconds } = metadata;

  const listenPercentage =
    durationSeconds > 0 ? Math.min(100, Math.round((listeningSeconds / durationSeconds) * 100)) : 0;

  const now = new Date();
  const { year, month, dayOfWeek, hour, dateKey } = getAppDate(now);

  await Promise.all([
    TrackModel.updateOne(
      { trackId },
      { $inc: { globalPlayCount: counted ? 1 : 0 }, $set: metadata },
      { upsert: true }
    ),

    TrackStatModel.updateOne(
      { userId, trackId },
      {
        $inc: {
          playCount: counted ? 1 : 0,
          totalListening: listenPercentage,
          skipCount: skipped ? 1 : 0
        },
        $set: { lastPlayedAt: now }
      },
      { upsert: true }
    ),

    ListenEventModel.create({
      userId,
      trackId,
      artist,
      year,
      month,
      dayOfWeek,
      hour,
      dateKey,
      listeningSeconds,
      durationSeconds,
      counted,
      skipped,
      source,
      mode,
      device,
      effects
    })
  ]);

  return { success: true };
});
