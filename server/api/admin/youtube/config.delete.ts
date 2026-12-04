import { SystemConfig } from '../../../models/SystemConfig';
import { resetAllInnertube } from '../../../utils/innertube';
import { assertDeveloperSession } from '../../../utils/session';
import { resetDeviceAuth } from '../../../utils/youtubeDeviceAuth';

type YouTubeConfigKey = 'cookies' | 'poToken' | 'visitorData' | 'oauth';

const CONFIG_DB_KEY_MAP: Record<YouTubeConfigKey, string> = {
  cookies: 'youtube_cookies',
  poToken: 'youtube_po_token',
  visitorData: 'youtube_visitor_data',
  oauth: 'youtube_oauth'
};

function isYouTubeConfigKey(value: string): value is YouTubeConfigKey {
  return value in CONFIG_DB_KEY_MAP;
}

export default defineEventHandler(async (event) => {
  await assertDeveloperSession(event);

  const query = getQuery(event);
  const rawKey = typeof query.key === 'string' ? query.key.trim() : '';

  if (!isYouTubeConfigKey(rawKey)) {
    throw createError({ statusCode: 400, message: 'Invalid config key' });
  }

  const dbKey = CONFIG_DB_KEY_MAP[rawKey];
  await SystemConfig.deleteOne({ key: dbKey });

  if (rawKey === 'oauth') {
    resetDeviceAuth();
  }

  resetAllInnertube();

  return { success: true, deletedKey: rawKey };
});
