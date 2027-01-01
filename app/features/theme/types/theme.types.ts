export type ThemeId = 'black' | 'graphite' | 'light';

export type LayoutId = 'calm' | 'cover' | 'studio' | 'glass';

export type AccentId = 'neutral' | 'cover' | 'coral' | 'blue' | 'green' | 'custom';

export type DecorId = 'christmas' | 'football' | 'walker';

export type DecorMode = 'auto' | 'walker' | 'none';

export type ActiveDecor = DecorId | 'none';

export type ThemePreviewPage = 'home' | 'playlist' | 'player';

export interface ThemeOption {
  id: ThemeId;
  dark: boolean;
  background: string;
}

export interface LayoutOption {
  id: LayoutId;
}

export interface AccentShades {
  dark: string;
  light: string;
  hero: string;
}

export interface AccentTokens {
  color: string;
  hero: string;
}

export interface AccentRequest {
  theme: ThemeId;
  accent: AccentId;
  decor: ActiveDecor;
  customColor: string;
  coverColor: string | null;
}

export interface MonthDay {
  month: number;
  day: number;
}

export interface YearlySeason {
  decor: DecorId;
  from: MonthDay;
  to: MonthDay;
}

export interface DatedSeason {
  decor: DecorId;
  from: string;
  to: string;
}

export interface AppearanceSettings {
  theme: ThemeId;
  layout: LayoutId;
  accent: AccentId;
  customColor: string;
  decor: DecorMode;
  isDecorAccent: boolean;
}

export interface LegacyAppearance {
  theme?: string;
  isAdaptive?: boolean;
}

export interface CustomColor {
  hex: string;
  h: number;
  s: number;
  l: number;
}

export interface CustomPalette {
  primary: CustomColor;
  secondary: CustomColor;
}

export interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  opacity: number;
  phase: number;
  phaseSpeed: number;
}

export interface SplashFontFace {
  src: string;
  weight: string;
  unicodeRange: string;
}

export interface SplashFont {
  faces: SplashFontFace[];
  headingWeight: string;
  headingSpacing: string;
}
