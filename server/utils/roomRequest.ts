import { RoomError } from './listeningRooms';
import { normalizeRoomCode } from './roomInput';
import { useAppSession } from './session';

import type { ServerSession } from '../types/auth.server.types';
import type { RoomRequest } from '../types/room.types';

export function requireRoomInput<T>(input: T | null): T {
  if (input === null) throw new RoomError('invalidInput');
  return input;
}

export function defineRoomHandler<T>(handler: (request: RoomRequest) => T | Promise<T>) {
  return defineEventHandler(async (event): Promise<T> => {
    const { t } = useServerTranslation(event);
    const session = await useAppSession(event);
    const { user } = session.data as Partial<ServerSession>;
    if (!user) {
      throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
    }

    try {
      return await handler({
        event,
        user: { sub: user.sub, name: user.name, picture: user.picture ?? '' },
        code: normalizeRoomCode(getRouterParam(event, 'code'))
      });
    } catch (error) {
      if (!(error instanceof RoomError)) throw error;
      throw createError({
        statusCode: error.statusCode,
        message: t(`rooms.errors.${error.key}`),
        data: { key: error.key }
      });
    }
  });
}
