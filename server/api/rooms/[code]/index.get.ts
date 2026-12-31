import { previewRoom } from '../../../utils/listeningRooms';
import { defineRoomHandler } from '../../../utils/roomRequest';

export default defineRoomHandler(({ code }) => previewRoom(code));
