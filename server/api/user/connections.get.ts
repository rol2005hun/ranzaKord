import { resolveUserRank } from '#shared/utils/rank';

import { UserModel } from '../../models/User';
import { useAppSession } from '../../utils/session';

import type { ServerSession } from '../../types/auth.server.types';

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const targetSub = query.id as string;
  const type = query.type as string;

  if (!targetSub || !['followers', 'following'].includes(type)) {
    throw createError({ statusCode: 400, message: 'Invalid or missing user ID and type' });
  }

  const session = await useAppSession(event);
  const sessionData = session.data as Partial<ServerSession>;
  const viewerSub = sessionData.user?.sub;

  const user = await UserModel.findOne({ sub: targetSub })
    .select('sub isPublicProfile followers following')
    .lean();
  if (!user) {
    throw createError({ statusCode: 404, message: 'User not found' });
  }

  if (user.isPublicProfile === false && viewerSub !== targetSub) {
    throw createError({ statusCode: 403, message: 'Profile is private' });
  }

  const subs = type === 'followers' ? user.followers || [] : user.following || [];

  if (subs.length === 0) {
    return { users: [], anonymousCount: 0 };
  }

  const connections = await UserModel.find({ sub: { $in: subs } })
    .select('sub name picture roles isPublicProfile')
    .lean();

  const viewer = viewerSub
    ? await UserModel.findOne({ sub: viewerSub }).select('following').lean()
    : null;
  const followedSubs = new Set(viewer?.following ?? []);

  const publicUsers = [];
  let anonymousCount = 0;

  for (const conn of connections) {
    if (conn.isPublicProfile !== false) {
      publicUsers.push({
        sub: conn.sub,
        name: conn.name,
        picture: conn.picture,
        rank: resolveUserRank(conn.roles),
        isFollowed: followedSubs.has(conn.sub)
      });
    } else {
      anonymousCount++;
    }
  }

  return {
    users: publicUsers,
    anonymousCount
  };
});
