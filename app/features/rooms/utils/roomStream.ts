import type { RoomStreamHandlers } from '../types/rooms.types';

const MESSAGE_END = '\n\n';
const DATA_PREFIX = 'data: ';

function readMessage(message: string, { onEvent }: RoomStreamHandlers): void {
  const lines = message.split('\n');
  if (lines.some((line) => line.startsWith('event: '))) return;
  const data = lines
    .filter((line) => line.startsWith(DATA_PREFIX))
    .map((line) => line.slice(DATA_PREFIX.length))
    .join('\n');
  if (data) onEvent(data);
}

export async function readRoomStream(
  body: ReadableStream<Uint8Array>,
  handlers: RoomStreamHandlers
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    handlers.onActivity();
    buffer += decoder.decode(value, { stream: true });
    const messages = buffer.split(MESSAGE_END);
    buffer = messages.pop() ?? '';
    messages.forEach((message) => readMessage(message, handlers));
  }
}
