import { controlRoomPlayback } from '../../../utils/listeningRooms';
import { parsePlaybackAction } from '../../../utils/roomInput';
import { defineRoomHandler, requireRoomInput } from '../../../utils/roomRequest';

export default defineRoomHandler(async ({ event, user, code }) => {
  const action = requireRoomInput(parsePlaybackAction(await readBody<unknown>(event)));
  return controlRoomPlayback(code, user.sub, action);
});
