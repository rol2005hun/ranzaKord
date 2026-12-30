import type { SplashFont, SplashFontFace } from '../types/theme.types';

function unquote(value: string): string {
  return value.trim().replace(/^['"]|['"]$/g, '');
}

function toAbsoluteUrls(src: string, base: string): string {
  return src.replace(
    /url\(\s*['"]?([^'")]+)['"]?\s*\)/g,
    (_, url: string) => `url("${new URL(url, base).href}")`
  );
}

function readRules(sheet: CSSStyleSheet): CSSRule[] {
  try {
    return Array.from(sheet.cssRules);
  } catch {
    return [];
  }
}

export function readSplashFont(): SplashFont | null {
  const styles = getComputedStyle(document.documentElement);
  const family = unquote(styles.getPropertyValue('--font-sans').split(',')[0] ?? '');
  if (!family) return null;

  const faces: SplashFontFace[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    for (const rule of readRules(sheet)) {
      if (!(rule instanceof CSSFontFaceRule)) continue;
      if (unquote(rule.style.getPropertyValue('font-family')) !== family) continue;
      faces.push({
        src: toAbsoluteUrls(rule.style.getPropertyValue('src'), sheet.href ?? location.href),
        weight: rule.style.getPropertyValue('font-weight') || 'normal',
        unicodeRange: rule.style.getPropertyValue('unicode-range') || 'U+0-10FFFF'
      });
    }
  }
  if (faces.length === 0) return null;

  return {
    faces,
    headingWeight: styles.getPropertyValue('--font-weight-heading').trim(),
    headingSpacing: styles.getPropertyValue('--heading-spacing').trim()
  };
}
