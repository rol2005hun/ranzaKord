import { addRoomTrack } from '../../../../utils/listeningRooms';
import { parseRoomTrack } from '../../../../utils/roomInput';
import { defineRoomHandler, requireRoomInput } from '../../../../utils/roomRequest';

export default defineRoomHandler(async ({ event, user, code }) => {
  const track = requireRoomInput(parseRoomTrack(await readBody<unknown>(event)));
  return addRoomTrack(code, user.sub, track);
});
