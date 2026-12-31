import { useAppSession } from '../../utils/session';
import { getSessionSecret } from '../../utils/sessionSecret';
import { createStreamTicket, STREAM_TICKET_LIFETIME_MS } from '../../utils/streamTicket';

import type { ServerSession } from '../../types/auth.server.types';
import type { StreamTicketResponse } from '../../types/stream.types';

export default defineEventHandler(async (event): Promise<StreamTicketResponse> => {
  const { t } = useServerTranslation(event);
  const session = await useAppSession(event);
  const { user } = session.data as Partial<ServerSession>;
  if (!user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }

  setResponseHeader(event, 'Cache-Control', 'no-store');
  return {
    ticket: createStreamTicket(user.sub, getSessionSecret()),
    expiresInMs: STREAM_TICKET_LIFETIME_MS
  };
});
