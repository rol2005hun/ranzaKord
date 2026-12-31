import { ensureContrast } from '@/utils/color';

import { ACCENT_SHADES, DECOR_SHADES, THEME_OPTIONS } from '../constants/appearance';

import type { AccentRequest, AccentShades, AccentTokens } from '../types/theme.types';

const HERO_TEXT_COLOR = '#ffffff';

function getShades(request: AccentRequest): AccentShades | null {
  if (request.decor !== 'none') return DECOR_SHADES[request.decor];
  if (request.accent === 'custom') return null;
  if (request.accent === 'cover') return request.coverColor ? null : ACCENT_SHADES.neutral;
  return ACCENT_SHADES[request.accent];
}

export function resolveAccent(request: AccentRequest): AccentTokens {
  const theme = THEME_OPTIONS.find(({ id }) => id === request.theme) ?? THEME_OPTIONS[0]!;
  const shades = getShades(request);
  if (shades) {
    return { color: theme.dark ? shades.dark : shades.light, hero: shades.hero };
  }
  const base =
    request.accent === 'cover' && request.coverColor ? request.coverColor : request.customColor;
  return {
    color: ensureContrast(base, theme.background),
    hero: ensureContrast(base, HERO_TEXT_COLOR)
  };
}
