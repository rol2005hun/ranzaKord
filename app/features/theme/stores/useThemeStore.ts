import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';

import { getContrastColor, hexToHsl } from '@/utils/color';

import { THEME_OPTIONS } from '../constants/appearance';
import { resolveAccent } from '../utils/accent';
import { migrateLegacyAppearance, normalizeAppearance } from '../utils/appearance';
import { resolveDecor } from '../utils/season';
import { readSplashFont } from '../utils/splashFont';

import type {
  AccentTokens,
  AccentId,
  ActiveDecor,
  AppearanceSettings,
  CustomPalette,
  DecorMode,
  LayoutId,
  ThemeId
} from '../types/theme.types';
import type { ColorPalette } from '@/utils/colorExtraction';

const SPLASH_COLORS_KEY = 'splash-colors';
const SPLASH_FONT_KEY = 'splash-font';
const COOKIE_OPTIONS = { maxAge: 31536000, path: '/', sameSite: 'lax' } as const;

export const useThemeStore = defineStore('theme', () => {
  const appearanceCookie = useCookie<AppearanceSettings | null>('appearance', {
    ...COOKIE_OPTIONS,
    default: () => null
  });
  const adaptivePaletteCookie = useCookie<ColorPalette | null>('theme-adaptive-palette', {
    ...COOKIE_OPTIONS,
    default: () => null
  });
  const legacyTheme = useCookie<string | null>('theme-id', { default: () => null });
  const legacyAdaptive = useCookie<boolean | null>('theme-adaptive', { default: () => null });

  const initial = appearanceCookie.value
    ? normalizeAppearance(appearanceCookie.value)
    : migrateLegacyAppearance({
        theme: legacyTheme.value ?? undefined,
        isAdaptive: Boolean(legacyAdaptive.value)
      });

  const themeId = ref<ThemeId>(initial.theme);
  const layoutId = ref<LayoutId>(initial.layout);
  const accentId = ref<AccentId>(initial.accent);
  const customColor = ref<string>(initial.customColor);
  const decorMode = ref<DecorMode>(initial.decor);
  const isDecorAccent = ref<boolean>(initial.isDecorAccent);
  const adaptivePalette = ref<ColorPalette | null>(adaptivePaletteCookie.value);
  const today = ref<Date>(new Date());

  const activeDecor = computed<ActiveDecor>(() => resolveDecor(decorMode.value, today.value));
  const hasDecorAccent = computed(() => isDecorAccent.value && activeDecor.value !== 'none');
  const isAdaptiveThemeEnabled = computed(
    () => accentId.value === 'cover' && !hasDecorAccent.value
  );

  const appearance = computed<AppearanceSettings>(() => ({
    theme: themeId.value,
    layout: layoutId.value,
    accent: accentId.value,
    customColor: customColor.value,
    decor: decorMode.value,
    isDecorAccent: isDecorAccent.value
  }));

  function resolveAccentFor(theme: ThemeId): AccentTokens {
    return resolveAccent({
      theme,
      accent: accentId.value,
      decor: hasDecorAccent.value ? activeDecor.value : 'none',
      customColor: customColor.value,
      coverColor: adaptivePalette.value?.primary ?? null
    });
  }

  function getAccentVariables(hex: string): Record<string, string> {
    const { h, s, l } = hexToHsl(hex);
    return {
      '--color-primary-h': String(h),
      '--color-primary-s': `${s}%`,
      '--color-primary-l': `${l}%`,
      '--color-primary-foreground': getContrastColor(hex)
    };
  }

  const accentTokens = computed(() => resolveAccentFor(themeId.value));

  const darkSurfaceVariables = computed(() => getAccentVariables(resolveAccentFor('black').color));

  const currentCustomPalette = computed<CustomPalette>(() => {
    const { color } = accentTokens.value;
    const secondary = isAdaptiveThemeEnabled.value
      ? (adaptivePalette.value?.secondary ?? color)
      : color;
    return {
      primary: { hex: color, ...hexToHsl(color) },
      secondary: { hex: secondary, ...hexToHsl(secondary) }
    };
  });

  const cssVariables = computed<Record<string, string>>(() => {
    const { hero } = accentTokens.value;
    return {
      ...getAccentVariables(currentCustomPalette.value.primary.hex),
      '--color-hero': hero,
      '--color-hero-foreground': getContrastColor(hero)
    };
  });

  const htmlAttributes = computed<Record<string, string>>(() => ({
    'data-theme': themeId.value,
    'data-layout': layoutId.value,
    'data-decor': activeDecor.value
  }));

  watch(appearance, (value) => {
    appearanceCookie.value = value;
    applyToDom();
  });

  watch(adaptivePalette, (value) => {
    adaptivePaletteCookie.value = value;
    applyToDom();
  });

  function rememberSplashColors(): void {
    const theme = THEME_OPTIONS.find(({ id }) => id === themeId.value);
    if (!theme) return;
    localStorage.setItem(
      SPLASH_COLORS_KEY,
      JSON.stringify({
        background: theme.background,
        text: getContrastColor(theme.background),
        accent: accentTokens.value.color
      })
    );
  }

  function rememberSplashFont(): void {
    const font = readSplashFont();
    if (font) localStorage.setItem(SPLASH_FONT_KEY, JSON.stringify(font));
  }

  function applyToDom(): void {
    if (!import.meta.client) return;
    const root = document.documentElement;
    for (const [name, value] of Object.entries(htmlAttributes.value)) {
      root.setAttribute(name, value);
    }
    for (const [name, value] of Object.entries(cssVariables.value)) {
      root.style.setProperty(name, value);
    }
    rememberSplashColors();
    rememberSplashFont();
  }

  function setTheme(id: ThemeId): void {
    themeId.value = id;
    if (!import.meta.client) return;
    const root = document.documentElement;
    root.classList.add('no-transition');
    applyToDom();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => root.classList.remove('no-transition'));
    });
  }

  function setLayout(id: LayoutId): void {
    layoutId.value = id;
  }

  function setAccent(id: AccentId): void {
    accentId.value = id;
    isDecorAccent.value = false;
  }

  function setCustomColor(hex: string): void {
    customColor.value = hex;
    setAccent('custom');
  }

  function setDecor(mode: DecorMode): void {
    decorMode.value = mode;
    isDecorAccent.value = true;
  }

  function enableDecorAccent(): void {
    isDecorAccent.value = true;
  }

  function applyAppearance(value: unknown): void {
    const next = normalizeAppearance(value);
    themeId.value = next.theme;
    layoutId.value = next.layout;
    accentId.value = next.accent;
    customColor.value = next.customColor;
    decorMode.value = next.decor;
    isDecorAccent.value = next.isDecorAccent;
  }

  function initialize(): void {
    today.value = new Date();
    applyToDom();
  }

  return {
    themeId,
    layoutId,
    accentId,
    customColor,
    decorMode,
    isDecorAccent,
    adaptivePalette,
    today,
    activeDecor,
    hasDecorAccent,
    isAdaptiveThemeEnabled,
    appearance,
    currentCustomPalette,
    cssVariables,
    darkSurfaceVariables,
    htmlAttributes,
    setTheme,
    setLayout,
    setAccent,
    setCustomColor,
    setDecor,
    enableDecorAccent,
    applyAppearance,
    initialize
  };
});
