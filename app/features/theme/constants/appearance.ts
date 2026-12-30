import type {
  AccentId,
  AccentShades,
  AppearanceSettings,
  DatedSeason,
  DecorId,
  DecorMode,
  LayoutOption,
  ThemeOption,
  YearlySeason
} from '../types/theme.types';

export const THEME_OPTIONS: ThemeOption[] = [
  { id: 'black', dark: true, background: '#000000' },
  { id: 'graphite', dark: true, background: '#17181a' },
  { id: 'light', dark: false, background: '#ffffff' }
];

export const LAYOUT_OPTIONS: LayoutOption[] = [
  { id: 'calm', sidebar: 'wide', queuePanel: false },
  { id: 'cover', sidebar: 'rail', queuePanel: false },
  { id: 'studio', sidebar: 'wide', queuePanel: true }
];

export const ACCENT_SHADES: Record<Exclude<AccentId, 'cover' | 'custom'>, AccentShades> = {
  neutral: { dark: '#ffffff', light: '#121212', hero: '#2a2a2a' },
  coral: { dark: '#ff7f50', light: '#b04010', hero: '#a03c14' },
  blue: { dark: '#6cabff', light: '#1f5fd0', hero: '#1c4fa8' },
  green: { dark: '#4cc38a', light: '#177347', hero: '#17633e' }
};

export const DECOR_SHADES: Record<DecorId, AccentShades> = {
  christmas: { dark: '#ff7a72', light: '#b3202a', hero: '#9c1c24' },
  football: { dark: '#4cc38a', light: '#177347', hero: '#17633e' },
  walker: { dark: '#ffde00', light: '#121212', hero: '#ffde00' }
};

export const ACCENT_IDS: AccentId[] = ['neutral', 'cover', 'coral', 'blue', 'green', 'custom'];

export const DECOR_MODES: DecorMode[] = ['auto', 'christmas', 'football', 'walker', 'none'];

export const YEARLY_SEASONS: YearlySeason[] = [
  { decor: 'christmas', from: { month: 12, day: 1 }, to: { month: 1, day: 6 } }
];

export const DATED_SEASONS: DatedSeason[] = [
  { decor: 'football', from: '2028-06-09', to: '2028-07-09' },
  { decor: 'football', from: '2030-06-08', to: '2030-07-21' }
];

export const DEFAULT_CUSTOM_COLOR = '#7430e8';

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  theme: 'black',
  layout: 'calm',
  accent: 'neutral',
  customColor: DEFAULT_CUSTOM_COLOR,
  decor: 'auto',
  isDecorAccent: true
};
