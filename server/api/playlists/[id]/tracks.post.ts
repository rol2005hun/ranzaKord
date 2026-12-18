import mongoose from 'mongoose';

import { PlaylistModel } from '../../../models/Playlist';
import { useAppSession } from '../../../utils/session';

import type { ServerSession } from '../../../types/auth.server.types';

interface AddTrackArtist {
  name: string;
  channelId?: string;
}

interface AddTrackBody {
  videoId: string;
  title: string;
  artist: string;
  artistId?: string;
  artists?: AddTrackArtist[];
  thumbnailUrl: string;
  durationMs: number;
}

export default defineEventHandler(async (event): Promise<{ success: boolean }> => {
  const session = await useAppSession(event);
  const sessionData = session.data as Partial<ServerSession>;
  const { t } = useServerTranslation(event);

  if (!sessionData.accessToken || !sessionData.user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }

  const id = getRouterParam(event, 'id');
  if (!id) throw createError({ statusCode: 400, message: t('playlists.errors.missingId') });

  if (!mongoose.isValidObjectId(id)) {
    throw createError({ statusCode: 404, message: t('playlists.errors.notFound') });
  }

  const body = await readBody<Partial<AddTrackBody>>(event);
  if (!body?.videoId || !body.title) {
    throw createError({ statusCode: 400, message: t('playlists.errors.missingTrackInfo') });
  }

  const playlist = await PlaylistModel.findOne({ _id: id }, { userId: 1, collaborators: 1 }).lean();
  if (!playlist) throw createError({ statusCode: 404, message: t('playlists.errors.notFound') });

  const isOwner = playlist.userId === sessionData.user.sub;
  const isCollaborator = playlist.collaborators?.includes(sessionData.user.sub);

  if (!isOwner && !isCollaborator) {
    throw createError({ statusCode: 403, message: t('core.errors.unauthorized') });
  }

  await PlaylistModel.updateOne(
    {
      _id: id,
      'items.videoId': { $ne: body.videoId }
    },
    {
      $push: {
        items: {
          videoId: body.videoId,
          title: body.title,
          artist: body.artist || '',
          artistId: body.artistId,
          artists: body.artists ?? [],
          thumbnailUrl: body.thumbnailUrl || '',
          durationMs: body.durationMs || 0,
          addedAt: new Date(),
          addedBy: sessionData.user.sub
        }
      }
    }
  );

  return { success: true };
});
