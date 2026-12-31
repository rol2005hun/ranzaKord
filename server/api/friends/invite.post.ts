import { UserModel } from '../../models/User';
import { sendInvite } from '../../utils/presence';
import { useAppSession } from '../../utils/session';

import type { ServerSession } from '../../types/auth.server.types';

export default defineEventHandler(async (event) => {
  const { t } = useServerTranslation(event);
  const session = await useAppSession(event);
  const { user } = session.data as Partial<ServerSession>;
  if (!user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }
  const body = await readBody<{ sub?: unknown } | null>(event);
  const targetSub = body?.sub;
  if (typeof targetSub !== 'string' || !targetSub) {
    throw createError({ statusCode: 400, message: t('friends.errors.inviteFailed') });
  }

  const [viewer, target] = await Promise.all([
    UserModel.exists({ sub: user.sub, following: targetSub }),
    UserModel.exists({ sub: targetSub, following: user.sub, isPublicProfile: { $ne: false } })
  ]);
  if (!viewer || !target) {
    throw createError({ statusCode: 403, message: t('friends.errors.notFriends') });
  }
  const from = { sub: user.sub, name: user.name, picture: user.picture ?? '' };
  if (!sendInvite(from, targetSub)) {
    throw createError({ statusCode: 409, message: t('friends.errors.inviteFailed') });
  }
  return { success: true };
});
