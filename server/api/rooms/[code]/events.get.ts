import { createEventStream } from 'h3';

import { subscribeToRoom } from '../../../utils/listeningRooms';
import { defineRoomHandler } from '../../../utils/roomRequest';

import type { RoomEvent } from '../../../types/room.types';

const HEARTBEAT_MS = 20_000;

export default defineRoomHandler(async ({ event, user, code }) => {
  const stream = createEventStream(event);
  const send = (roomEvent: RoomEvent): void => {
    stream.push(JSON.stringify(roomEvent)).catch(() => {});
    if (roomEvent.type === 'closed') stream.close().catch(() => {});
  };

  const unsubscribe = subscribeToRoom(code, user.sub, send);
  const heartbeat = setInterval(() => {
    stream.push({ event: 'ping', data: String(Date.now()) }).catch(() => {});
  }, HEARTBEAT_MS);
  stream.onClosed(() => {
    clearInterval(heartbeat);
    unsubscribe();
  });

  setResponseHeader(event, 'X-Accel-Buffering', 'no');
  await stream.send();
});
