import { describe, expect, it } from 'vitest';

import { createFrameLimiter } from '../../app/features/player/utils/canvas';

describe('createFrameLimiter', () => {
  it.each([60, 144])('draws about 30 frames a second on a %i Hz display', (refreshRate) => {
    const shouldDraw = createFrameLimiter();
    const frames = Array.from({ length: refreshRate }, (_, index) => (index * 1000) / refreshRate);
    const drawn = frames.filter((now) => shouldDraw(now)).length;
    expect(drawn).toBeGreaterThanOrEqual(28);
    expect(drawn).toBeLessThanOrEqual(36);
  });
});
