import { UserModel } from '../../models/User';
import { useAppSession } from '../../utils/session';

import type { ServerSession } from '../../types/auth.server.types';

export default defineEventHandler(async (event) => {
  const session = await useAppSession(event);
  const sessionData = session.data as Partial<ServerSession>;
  const { t } = useServerTranslation(event);

  if (!sessionData.accessToken || !sessionData.user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }

  const body = await readBody<{ action: 'follow' | 'unfollow'; targetSub: string }>(event);
  if (!body || !['follow', 'unfollow'].includes(body.action) || !body.targetSub) {
    throw createError({ statusCode: 400, message: 'Invalid request' });
  }

  const currentSub = sessionData.user.sub;
  if (body.targetSub === currentSub) {
    throw createError({ statusCode: 400, message: 'Cannot follow yourself' });
  }

  const [currentUser, targetUser] = await Promise.all([
    UserModel.findOne({ sub: currentSub }).select('sub').lean(),
    UserModel.findOne({ sub: body.targetSub }).select('sub isPublicProfile').lean()
  ]);

  if (!currentUser || !targetUser) {
    throw createError({ statusCode: 404, message: 'User not found' });
  }

  if (targetUser.isPublicProfile === false && body.action === 'follow') {
    throw createError({ statusCode: 403, message: 'Profile is private' });
  }

  if (body.action === 'follow') {
    await Promise.all([
      UserModel.updateOne({ sub: targetUser.sub }, { $addToSet: { followers: currentSub } }),
      UserModel.updateOne({ sub: currentSub }, { $addToSet: { following: targetUser.sub } })
    ]);
  } else {
    await Promise.all([
      UserModel.updateOne({ sub: targetUser.sub }, { $pull: { followers: currentSub } }),
      UserModel.updateOne({ sub: currentSub }, { $pull: { following: targetUser.sub } })
    ]);
  }

  return { success: true };
});
