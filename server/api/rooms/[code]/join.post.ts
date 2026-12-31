import { joinRoom } from '../../../utils/listeningRooms';
import { defineRoomHandler } from '../../../utils/roomRequest';

export default defineRoomHandler(({ user, code }) => joinRoom(code, user));
