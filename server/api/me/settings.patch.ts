import { UserModel } from '../../models/User';

import type { ServerSession } from '../../types/auth.server.types';

const ALLOWED_SETTINGS_KEYS = new Set<string>([
  'crossfadeEnabled',
  'crossfadeDuration',
  'crossfadeType',
  'isKaraoke',
  'isAudioReactiveLyrics',
  'isAdaptiveThemeEnabled',
  'appearance',
  'theme',
  'customColor',
  'customColors',
  'visualizerStyle',
  'eqEnabled',
  'eqPreset',
  'eqBands',
  'playbackOrder',
  'isSlowedReverb',
  'isNightcore',
  'reverbPreset',
  'isSpatialAudio',
  'isStereoWidener',
  'bassBoostEnabled',
  'playbackSpeed',
  'preservesPitch',
  'sponsorBlockEnabled',
  'globalShortcutsEnabled'
]);

export default defineEventHandler(async (event) => {
  const { t } = useServerTranslation(event);
  let session;
  try {
    session = await useAppSession(event);
  } catch {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }
  const sessionData = session.data as Partial<ServerSession>;

  if (!sessionData.accessToken || !sessionData.user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }

  const body = await readBody<Record<string, unknown>>(event);

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createError({ statusCode: 400, message: 'Invalid payload' });
  }

  const updates: Record<string, unknown> = {};

  if ('isPublicProfile' in body) {
    updates['isPublicProfile'] = Boolean(body.isPublicProfile);
  }
  if ('showPlaylists' in body) {
    updates['showPlaylists'] = Boolean(body.showPlaylists);
  }
  if ('shareActivity' in body) {
    updates['shareActivity'] = Boolean(body.shareActivity);
  }

  for (const [key, value] of Object.entries(body)) {
    if (ALLOWED_SETTINGS_KEYS.has(key) && value !== undefined) {
      updates[`settings.${key}`] = value;
    }
  }

  const user =
    Object.keys(updates).length > 0
      ? await UserModel.findOneAndUpdate(
          { sub: sessionData.user.sub },
          { $set: updates },
          { returnDocument: 'after' }
        )
          .select('settings isPublicProfile showPlaylists shareActivity')
          .lean()
      : await UserModel.findOne({ sub: sessionData.user.sub })
          .select('settings isPublicProfile showPlaylists shareActivity')
          .lean();

  if (!user) {
    throw createError({ statusCode: 404, message: 'User not found' });
  }

  return {
    success: true,
    settings: user.settings,
    isPublicProfile: user.isPublicProfile,
    showPlaylists: user.showPlaylists,
    shareActivity: user.shareActivity
  };
});
