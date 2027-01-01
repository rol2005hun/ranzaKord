import { describe, expect, it } from 'vitest';

import { THEME_OPTIONS } from '../../app/features/theme/constants/appearance';
import { resolveAccent } from '../../app/features/theme/utils/accent';
import {
  migrateLegacyAppearance,
  normalizeAppearance
} from '../../app/features/theme/utils/appearance';
import { getSeasonalDecor, resolveDecor } from '../../app/features/theme/utils/season';
import { getContrastRatio } from '../../app/utils/color';

import type { AccentId, ActiveDecor } from '../../app/features/theme/types/theme.types';

describe('seasonal decoration', () => {
  it.each([
    [2026, 10, 30, 'none'],
    [2026, 11, 1, 'christmas'],
    [2027, 0, 6, 'christmas'],
    [2027, 0, 7, 'none'],
    [2028, 5, 9, 'football'],
    [2028, 6, 10, 'none']
  ])('resolves %i-%i-%i to %s', (year, month, day, expected) => {
    expect(getSeasonalDecor(new Date(year, month, day))).toBe(expected);
  });

  it('never turns walker on automatically and respects manual choices', () => {
    expect(resolveDecor('walker', new Date(2027, 4, 1))).toBe('walker');
    expect(resolveDecor('none', new Date(2026, 11, 24))).toBe('none');
  });

  it.each(['christmas', 'football'])('turns a saved %s choice into the automatic one', (decor) => {
    expect(normalizeAppearance({ decor }).decor).toBe('auto');
  });
});

describe('accent colors', () => {
  const accents: AccentId[] = ['neutral', 'cover', 'coral', 'blue', 'green', 'custom'];
  const decors: ActiveDecor[] = ['none', 'christmas', 'football', 'walker'];

  it('stays readable on every theme, even with extreme custom colors', () => {
    for (const { id: theme, background } of THEME_OPTIONS) {
      for (const accent of accents) {
        for (const decor of decors) {
          for (const color of ['#ffff00', '#000033', '#7430e8', '#808080']) {
            const { color: result } = resolveAccent({
              theme,
              accent,
              decor,
              customColor: color,
              coverColor: color
            });
            expect(getContrastRatio(result, background)).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    }
  });
});

describe('legacy theme migration', () => {
  it('maps the old themes to the new settings', () => {
    expect(migrateLegacyAppearance({ theme: 'rose' }).theme).toBe('light');
    expect(migrateLegacyAppearance({ theme: 'future' }).theme).toBe('black');
    expect(migrateLegacyAppearance({ theme: 'walker' }).decor).toBe('walker');
    expect(migrateLegacyAppearance({ isAdaptive: true }).accent).toBe('cover');
  });
});
