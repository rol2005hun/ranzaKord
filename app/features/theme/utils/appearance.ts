import {
  ACCENT_IDS,
  DECOR_MODES,
  DEFAULT_APPEARANCE,
  LAYOUT_OPTIONS,
  THEME_OPTIONS
} from '../constants/appearance';

import type { AppearanceSettings, LegacyAppearance } from '../types/theme.types';

const HEX_COLOR = /^#[a-f\d]{6}$/i;

function pick<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.find((option) => option === value) ?? fallback;
}

export function normalizeAppearance(value: unknown): AppearanceSettings {
  const input = (value && typeof value === 'object' ? value : {}) as Partial<AppearanceSettings>;
  return {
    theme: pick(
      input.theme,
      THEME_OPTIONS.map(({ id }) => id),
      DEFAULT_APPEARANCE.theme
    ),
    layout: pick(
      input.layout,
      LAYOUT_OPTIONS.map(({ id }) => id),
      DEFAULT_APPEARANCE.layout
    ),
    accent: pick(input.accent, ACCENT_IDS, DEFAULT_APPEARANCE.accent),
    customColor:
      typeof input.customColor === 'string' && HEX_COLOR.test(input.customColor)
        ? input.customColor
        : DEFAULT_APPEARANCE.customColor,
    decor: pick(input.decor, DECOR_MODES, DEFAULT_APPEARANCE.decor),
    isDecorAccent:
      typeof input.isDecorAccent === 'boolean'
        ? input.isDecorAccent
        : DEFAULT_APPEARANCE.isDecorAccent
  };
}

export function migrateLegacyAppearance(legacy: LegacyAppearance): AppearanceSettings {
  const isLight = ['light', 'ocean', 'rose'].includes(legacy.theme ?? '');
  return {
    ...DEFAULT_APPEARANCE,
    theme: isLight ? 'light' : 'black',
    accent: legacy.isAdaptive ? 'cover' : 'neutral',
    decor: legacy.theme === 'walker' ? 'walker' : 'auto'
  };
}
