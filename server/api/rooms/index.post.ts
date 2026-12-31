import { createRoom } from '../../utils/listeningRooms';
import { DEFAULT_ROOM_SETTINGS, parseRoomSettings } from '../../utils/roomInput';
import { defineRoomHandler, requireRoomInput } from '../../utils/roomRequest';

export default defineRoomHandler(async ({ event, user }) => {
  const settings = requireRoomInput(parseRoomSettings(await readBody<unknown>(event)));
  return createRoom(user, { ...DEFAULT_ROOM_SETTINGS, ...settings });
});
