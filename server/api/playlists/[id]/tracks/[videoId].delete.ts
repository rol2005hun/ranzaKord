import mongoose from 'mongoose';
import type { H3Event } from 'h3';

import { PlaylistModel } from '../../../../models/Playlist';
import { useAppSession } from '../../../../utils/session';

import type { ServerSession } from '../../../../types/auth.server.types';

function resolveParam(event: H3Event, key: string): string | undefined {
  const routeParam = getRouterParam(event, key) ?? event.context.params?.[key];
  if (routeParam) {
    return routeParam;
  }

  const pathname = getRequestURL(event).pathname;
  const pathMatch = pathname.match(/\/api\/playlists\/([^/]+)\/tracks\/([^/]+)$/);
  if (!pathMatch) {
    return undefined;
  }

  return key === 'id' ? pathMatch[1] : pathMatch[2];
}

export default defineEventHandler(async (event): Promise<{ success: boolean }> => {
  const session = await useAppSession(event);
  const sessionData = session.data as Partial<ServerSession>;
  const { t } = useServerTranslation(event);

  if (!sessionData.accessToken || !sessionData.user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }

  const id = resolveParam(event, 'id');
  const videoId = resolveParam(event, 'videoId');
  if (!id || !videoId) {
    throw createError({ statusCode: 400, message: t('playlists.errors.missingParams') });
  }

  if (!mongoose.isValidObjectId(id)) {
    throw createError({ statusCode: 404, message: t('playlists.errors.notFound') });
  }

  const playlist = await PlaylistModel.findOne(
    { _id: id },
    { userId: 1, collaborators: 1, items: { $elemMatch: { videoId } } }
  ).lean();
  if (!playlist) throw createError({ statusCode: 404, message: t('playlists.errors.notFound') });

  const isOwner = playlist.userId === sessionData.user.sub;
  const isCollaborator = playlist.collaborators?.includes(sessionData.user.sub);

  if (!isOwner && !isCollaborator) {
    throw createError({ statusCode: 403, message: t('core.errors.unauthorized') });
  }

  const track = playlist.items?.[0];
  if (!track) {
    return { success: true };
  }

  if (!isOwner && track.addedBy !== sessionData.user.sub) {
    throw createError({ statusCode: 403, message: t('core.errors.unauthorized') });
  }

  await PlaylistModel.updateOne(
    { _id: id },
    {
      $pull: {
        items: { videoId }
      }
    }
  );

  return { success: true };
});
