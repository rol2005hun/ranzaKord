import { describe, expect, it, vi } from 'vitest';

import {
  getClockOffset,
  getExpectedPosition,
  getSyncAction
} from '../../app/features/rooms/utils/roomSync';
import { readRoomStream } from '../../app/features/rooms/utils/roomStream';

describe('room sync', () => {
  it('trusts the clock sample with the shortest round trip', () => {
    const samples = [
      { offsetMs: 900, roundTripMs: 400 },
      { offsetMs: 500, roundTripMs: 20 }
    ];
    expect(getClockOffset(samples)).toBe(500);
    expect(getClockOffset([])).toBe(0);
  });

  it('moves the expected position only while the room is playing', () => {
    const playback = { item: null, isPlaying: true, positionSeconds: 10, updatedAt: 1000 };
    expect(getExpectedPosition(playback, 3500)).toBe(12.5);
    expect(getExpectedPosition(playback, 500)).toBe(10);
    expect(getExpectedPosition({ ...playback, isPlaying: false }, 3500)).toBe(10);
  });

  it('corrects small drift with speed and large drift with a jump', () => {
    expect(getSyncAction(10.02, 10)).toEqual({ type: 'rate', rate: 1 });
    expect(getSyncAction(10.1, 10)).toEqual({ type: 'rate', rate: expect.closeTo(0.98) });
    expect(getSyncAction(9.5, 10)).toEqual({ type: 'rate', rate: 1.04 });
    expect(getSyncAction(12, 10)).toEqual({ type: 'seek' });
  });
});

describe('room stream', () => {
  it('puts split messages together and skips pings', async () => {
    const encoder = new TextEncoder();
    const chunks = ['data: {"a"', ':1}\n\nevent: ping\ndata: 5\n\nda', 'ta: {"b":2}\n\n'];
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
        controller.close();
      }
    });
    const onEvent = vi.fn();
    const onActivity = vi.fn();
    await readRoomStream(body, { onEvent, onActivity });

    expect(onEvent.mock.calls).toEqual([['{"a":1}'], ['{"b":2}']]);
    expect(onActivity).toHaveBeenCalledTimes(3);
  });
});
