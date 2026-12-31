import { describe, expect, it } from 'vitest';

import { isAllowedAppOrigin, sanitizeAuthSource } from '../../server/utils/origin';

describe('app origins', () => {
  it.each(['https://kord.ranzak.dev', 'http://tauri.localhost', 'http://192.168.1.12:3000'])(
    'trusts %s',
    (origin) => {
      expect(isAllowedAppOrigin(origin)).toBe(true);
    }
  );

  it.each([
    'https://someone-else.netlify.app',
    'https://ranzak.dev.example.com',
    'https://example.com'
  ])('rejects %s', (origin) => {
    expect(isAllowedAppOrigin(origin)).toBe(false);
    expect(sanitizeAuthSource(origin)).toBeNull();
  });
});
