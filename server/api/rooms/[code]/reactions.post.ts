import { reactInRoom } from '../../../utils/listeningRooms';
import { parseReaction } from '../../../utils/roomInput';
import { defineRoomHandler, requireRoomInput } from '../../../utils/roomRequest';

export default defineRoomHandler(async ({ event, user, code }) => {
  const emoji = requireRoomInput(parseReaction(await readBody<unknown>(event)));
  reactInRoom(code, user.sub, emoji);
  return { success: true };
});
