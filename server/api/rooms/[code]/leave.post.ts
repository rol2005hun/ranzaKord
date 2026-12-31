import { leaveRoom } from '../../../utils/listeningRooms';
import { defineRoomHandler } from '../../../utils/roomRequest';

export default defineRoomHandler(({ user, code }) => {
  leaveRoom(code, user.sub);
  return { success: true };
});
