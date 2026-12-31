import { describe, expect, it } from 'vitest';

import { createLensMap, supportsLens } from '../../app/features/theme/utils/glassLens';

const CHROME = 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36';
const SAFARI = 'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15';

describe('glass lens', () => {
  it('builds a map that matches the surface and stays neutral in the middle', () => {
    const map = decodeURIComponent(createLensMap(780, 74, 18));
    expect(map).toContain("width='780' height='74'");
    expect(map).toContain("width='744' height='38' rx='19' fill='#800080'");
  });

  it('is used only where the browser can bend the background and the machine is fast enough', () => {
    expect(supportsLens(CHROME, 8)).toBe(true);
    expect(supportsLens(CHROME, 4)).toBe(false);
    expect(supportsLens(SAFARI, 8)).toBe(false);
  });
});
