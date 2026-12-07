import mongoose from 'mongoose';

import { PlaylistModel } from '../../../models/Playlist';
import { UserModel } from '../../../models/User';
import { useAppSession } from '../../../utils/session';

import type { ServerSession } from '../../../types/auth.server.types';

interface CollaboratorBody {
  action: 'add' | 'remove';
  collaboratorSub: string;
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

  const body = await readBody<CollaboratorBody>(event);
  if (!body?.collaboratorSub || !['add', 'remove'].includes(body.action)) {
    throw createError({ statusCode: 400, message: 'Invalid request' });
  }

  const [playlistExists, targetUser] = await Promise.all([
    PlaylistModel.findOne({ _id: id, userId: sessionData.user.sub }).select('_id').lean(),
    UserModel.findOne({ sub: body.collaboratorSub }).select('sub').lean()
  ]);

  if (!playlistExists) {
    throw createError({ statusCode: 404, message: t('playlists.errors.notFound') });
  }

  if (!targetUser) {
    throw createError({ statusCode: 404, message: 'User not found' });
  }

  if (body.action === 'add') {
    await PlaylistModel.updateOne(
      { _id: id, userId: sessionData.user.sub },
      { $addToSet: { collaborators: body.collaboratorSub } }
    );
  } else {
    await PlaylistModel.updateOne(
      { _id: id, userId: sessionData.user.sub },
      { $pull: { collaborators: body.collaboratorSub } }
    );
  }

  return { success: true };
});
