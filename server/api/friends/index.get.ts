import { UserModel } from '../../models/User';
import { sortFriends, toFriend } from '../../utils/presence';
import { useAppSession } from '../../utils/session';

import type { ServerSession } from '../../types/auth.server.types';
import type { Friend } from '#shared/types/friends.types';

const MAX_FRIENDS = 200;

export default defineEventHandler(async (event): Promise<Friend[]> => {
  const { t } = useServerTranslation(event);
  const session = await useAppSession(event);
  const { user } = session.data as Partial<ServerSession>;
  if (!user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }

  const viewer = await UserModel.findOne({ sub: user.sub }).select('following').lean();
  const friends = await UserModel.find({
    sub: { $in: viewer?.following ?? [] },
    following: user.sub,
    isPublicProfile: { $ne: false }
  })
    .select('sub name picture roles shareActivity lastPlayback')
    .limit(MAX_FRIENDS)
    .lean();
  return sortFriends(friends.map(toFriend));
});
