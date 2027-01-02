import { describe, expect, it } from 'vitest';

import { countFittingRows } from '../../app/utils/skeletonRows';

describe('countFittingRows', () => {
  it.each([
    [500, 60, 8],
    [479, 60, 7],
    [20, 60, 1],
    [-100, 60, 3],
    [9000, 60, 30],
    [500, 0, 3]
  ])('fits rows in %i px when a row is %i px', (space, rowHeight, expected) => {
    expect(countFittingRows(space, rowHeight)).toBe(expected);
  });
});
