const REGEX_SPECIAL_CHARS = /[.*+?^${}()|[\]\\]/g;

export function escapeRegExp(input: string): string {
  return input.replace(REGEX_SPECIAL_CHARS, '\\$&');
}

export function isAllowedAppOrigin(rawOrigin: string | null | undefined): boolean {
  if (!rawOrigin || typeof rawOrigin !== 'string') return false;

  const trimmed = rawOrigin.trim();
  if (
    trimmed === 'tauri://localhost' ||
    trimmed === 'http://tauri.localhost' ||
    trimmed === 'https://tauri.localhost' ||
    trimmed === 'capacitor://localhost'
  ) {
    return true;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return false;
  }

  const host = parsed.hostname.toLowerCase();

  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host === 'tauri.localhost' ||
    host.endsWith('.tauri.localhost')
  ) {
    return true;
  }

  if (
    parsed.protocol === 'http:' &&
    (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(host))
  ) {
    return true;
  }

  if (host === 'ranzak.dev' || host.endsWith('.ranzak.dev') || host.endsWith('.netlify.app')) {
    return true;
  }

  const configuredUrls = [process.env.NUXT_SITE_URL, process.env.NUXT_PUBLIC_BASE_URL];
  for (const candidate of configuredUrls) {
    if (!candidate) continue;
    try {
      const allowedUrl = new URL(candidate);
      if (allowedUrl.origin === parsed.origin) {
        return true;
      }
    } catch {
      void 0;
    }
  }

  return false;
}

export function sanitizeAuthSource(rawSource: unknown): string | null {
  if (typeof rawSource !== 'string' || !rawSource.trim()) return null;
  const trimmed = rawSource.trim();
  if (!isAllowedAppOrigin(trimmed)) return null;
  if (trimmed === 'tauri://localhost') return trimmed;
  try {
    return new URL(trimmed).origin;
  } catch {
    return null;
  }
}
