import { updateRoomSettings } from '../../../utils/listeningRooms';
import { parseRoomSettings } from '../../../utils/roomInput';
import { defineRoomHandler, requireRoomInput } from '../../../utils/roomRequest';

export default defineRoomHandler(async ({ event, user, code }) => {
  const settings = requireRoomInput(parseRoomSettings(await readBody<unknown>(event)));
  return updateRoomSettings(code, user.sub, settings);
});
