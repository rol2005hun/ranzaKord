import { getRequiredAccess, hasAppAccess } from '../utils/access';
import { getSessionSecret } from '../utils/sessionSecret';
import { readStreamTicket } from '../utils/streamTicket';

import type { ServerSession } from '../types/auth.server.types';

export default defineEventHandler(async (event) => {
  if (event.method === 'OPTIONS') {
    return;
  }

  const requiredAccess = getRequiredAccess(event.path);
  if (requiredAccess === 'public') {
    return;
  }

  const { t } = useServerTranslation(event);

  if (requiredAccess === 'stream') {
    const { ticket } = getQuery(event);
    const sub = typeof ticket === 'string' ? readStreamTicket(ticket, getSessionSecret()) : null;
    if (sub) {
      if (await hasAppAccess(sub)) {
        return;
      }
      throw createError({ statusCode: 403, message: t('core.errors.noAccess') });
    }
  }

  let sessionData: Partial<ServerSession>;

  try {
    const session = await useAppSession(event);
    sessionData = session.data as Partial<ServerSession>;
  } catch {
    throw createError({ statusCode: 401, statusMessage: t('core.errors.unauthorized') });
  }

  if (
    !sessionData.accessToken ||
    !sessionData.user ||
    (typeof sessionData.expiresAt === 'number' && Date.now() > sessionData.expiresAt)
  ) {
    throw createError({ statusCode: 401, statusMessage: t('core.errors.unauthorized') });
  }

  if (requiredAccess !== 'session' && !(await hasAppAccess(sessionData.user.sub))) {
    throw createError({ statusCode: 403, message: t('core.errors.noAccess') });
  }
});
