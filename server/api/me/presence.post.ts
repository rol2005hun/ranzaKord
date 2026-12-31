import { getInvites, parsePresence, reportPresence } from '../../utils/presence';
import { useAppSession } from '../../utils/session';

import type { ServerSession } from '../../types/auth.server.types';
import type { PresenceResponse } from '#shared/types/friends.types';

export default defineEventHandler(async (event): Promise<PresenceResponse> => {
  const { t } = useServerTranslation(event);
  const session = await useAppSession(event);
  const { user } = session.data as Partial<ServerSession>;
  if (!user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }
  const report = parsePresence(await readBody<unknown>(event));
  if (!report) {
    throw createError({ statusCode: 400, message: t('player.errors.invalidPayload') });
  }
  reportPresence(user.sub, report);
  return { invites: getInvites(user.sub) };
});
