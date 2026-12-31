import { removeRoomTrack } from '../../../../utils/listeningRooms';
import { defineRoomHandler } from '../../../../utils/roomRequest';

export default defineRoomHandler(({ event, user, code }) =>
  removeRoomTrack(code, user.sub, getRouterParam(event, 'itemId') ?? '')
);
