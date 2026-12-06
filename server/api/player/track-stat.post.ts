import {
  ListenEventModel,
  type ListenDevice,
  type ListenMode,
  type ListenSource
} from '../../models/ListenEvent';
import { TrackModel } from '../../models/Track';
import { TrackStatModel } from '../../models/TrackStat';
import type { ServerSession } from '../../types/auth.server.types';

export default defineEventHandler(async (event) => {
  const session = await useAppSession(event);
  const sessionData = session.data as Partial<ServerSession>;

  const { t } = useServerTranslation(event);

  if (!sessionData.user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }

  const body = await readBody<{
    trackId?: string;
    title?: string;
    artist?: string;
    thumbnailUrl?: string;
    durationSeconds?: number;
    listeningSeconds?: number;
    skipped?: boolean;
    hour?: number;
    dayOfWeek?: number;
    dateKey?: string;
    source?: ListenSource;
    mode?: ListenMode;
    device?: ListenDevice;
    effects?: string[];
  }>(event);

  if (!body || typeof body.trackId !== 'string' || typeof body.listeningSeconds !== 'number') {
    throw createError({ statusCode: 400, message: t('player.errors.invalidPayload') });
  }

  const {
    trackId,
    title = '',
    artist = '',
    thumbnailUrl = '',
    durationSeconds = 0,
    listeningSeconds,
    skipped = false,
    hour,
    dayOfWeek,
    dateKey,
    source = 'direct',
    mode = 'normal',
    device = 'web',
    effects = []
  } = body;

  const now = new Date();
  const resolvedYear = now.getFullYear();
  const resolvedMonth = now.getMonth();
  const resolvedHour =
    typeof hour === 'number' && hour >= 0 && hour <= 23 ? Math.floor(hour) : now.getHours();
  const resolvedDayOfWeek =
    typeof dayOfWeek === 'number' && dayOfWeek >= 0 && dayOfWeek <= 6
      ? Math.floor(dayOfWeek)
      : now.getDay();
  const resolvedDateKey =
    typeof dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)
      ? dateKey
      : `${resolvedYear}-${String(resolvedMonth + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const MIN_PLAY_SECONDS = 20;
  const counted = listeningSeconds >= MIN_PLAY_SECONDS;

  const listenPercentage =
    durationSeconds > 0 ? Math.min(100, Math.round((listeningSeconds / durationSeconds) * 100)) : 0;

  await Promise.all([
    TrackModel.findOneAndUpdate(
      { trackId },
      {
        $inc: { globalPlayCount: counted ? 1 : 0 },
        $set: { title, artist, thumbnailUrl, durationSeconds }
      },
      { upsert: true, returnDocument: 'after' }
    ),

    TrackStatModel.findOneAndUpdate(
      { userId: sessionData.user.sub, trackId },
      {
        $inc: {
          playCount: counted ? 1 : 0,
          totalListening: listenPercentage,
          skipCount: skipped ? 1 : 0
        },
        $set: { lastPlayedAt: now }
      },
      { upsert: true, returnDocument: 'after' }
    ),

    ListenEventModel.create({
      userId: sessionData.user.sub,
      trackId,
      artist,
      year: resolvedYear,
      month: resolvedMonth,
      dayOfWeek: resolvedDayOfWeek,
      hour: resolvedHour,
      dateKey: resolvedDateKey,
      listeningSeconds: Math.max(0, Math.round(listeningSeconds)),
      durationSeconds: Math.max(0, Math.round(durationSeconds)),
      counted,
      skipped,
      source,
      mode,
      device,
      effects: Array.isArray(effects) ? effects.slice(0, 10) : []
    })
  ]);

  return { success: true };
});
