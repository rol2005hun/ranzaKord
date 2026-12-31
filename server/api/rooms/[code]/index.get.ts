import { previewRoom } from '../../../utils/listeningRooms';
import { defineRoomHandler } from '../../../utils/roomRequest';

export default defineRoomHandler(({ user, code }) => previewRoom(code, user.sub));
