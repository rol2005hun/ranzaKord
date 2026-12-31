import type { ServerSession } from '../types/auth.server.types';
import { UserModel } from '../models/User';

export interface MeResponse {
  sub: string;
  name: string;
  email: string;
  picture: string;
  hasAccess: boolean;
  roles?: string[];
  settings?: Record<string, unknown>;
  isPublicProfile?: boolean;
  showPlaylists?: boolean;
  shareActivity?: boolean;
  lastPlayback?: {
    videoId: string;
    currentTime: number;
    title?: string;
    artist?: string;
    thumbnailUrl?: string;
    durationSeconds?: number;
    updatedAt: string;
  };
}

export default defineEventHandler(async (event): Promise<MeResponse> => {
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

  if (sessionData.expiresAt && Date.now() > sessionData.expiresAt) {
    await session.clear();
    throw createError({ statusCode: 401, message: t('auth.errors.sessionExpired') });
  }

  const userDoc = await UserModel.findOne({ sub: sessionData.user.sub });

  return {
    sub: sessionData.user.sub,
    name: sessionData.user.name,
    email: sessionData.user.email,
    picture: sessionData.user.picture ?? '',
    hasAccess: userDoc?.hasAccess ?? false,
    roles: userDoc?.roles ?? [],
    settings: userDoc?.settings ?? {},
    isPublicProfile: userDoc?.isPublicProfile ?? true,
    showPlaylists: userDoc?.showPlaylists ?? true,
    shareActivity: userDoc?.shareActivity ?? true,
    lastPlayback: userDoc?.lastPlayback?.videoId
      ? {
          videoId: userDoc.lastPlayback.videoId,
          currentTime: userDoc.lastPlayback.currentTime ?? 0,
          title: userDoc.lastPlayback.title,
          artist: userDoc.lastPlayback.artist,
          thumbnailUrl: userDoc.lastPlayback.thumbnailUrl,
          durationSeconds: userDoc.lastPlayback.durationSeconds,
          updatedAt: userDoc.lastPlayback.updatedAt
            ? new Date(userDoc.lastPlayback.updatedAt).toISOString()
            : new Date().toISOString()
        }
      : undefined
  };
});
