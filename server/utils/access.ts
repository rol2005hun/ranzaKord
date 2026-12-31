import { UserModel } from '../models/User';

import type { AccessLevel } from '../types/auth.server.types';

const PUBLIC_PATHS = new Set(['/api/health', '/api/up', '/api/proxy-image', '/api/updater']);
const PUBLIC_PREFIX = '/api/_nuxt_icon/';
const STREAM_PATH = '/api/stream';
const SESSION_ONLY_PATH = '/api/me';
const GRANT_CACHE_MS = 60_000;
const MAX_CACHED_GRANTS = 5000;

const grantExpiries = new Map<string, number>();

export function getRequiredAccess(requestPath: string): AccessLevel {
  const path = requestPath.split('?')[0] ?? '';
  if (!path.startsWith('/api/') || path.startsWith(PUBLIC_PREFIX) || PUBLIC_PATHS.has(path)) {
    return 'public';
  }
  if (path === STREAM_PATH) {
    return 'stream';
  }
  return path === SESSION_ONLY_PATH ? 'session' : 'member';
}

export async function hasAppAccess(sub: string): Promise<boolean> {
  if ((grantExpiries.get(sub) ?? 0) > Date.now()) return true;
  grantExpiries.delete(sub);

  const user = await UserModel.findOne({ sub }).select('hasAccess').lean();
  if (user?.hasAccess !== true) return false;

  if (grantExpiries.size >= MAX_CACHED_GRANTS) grantExpiries.clear();
  grantExpiries.set(sub, Date.now() + GRANT_CACHE_MS);
  return true;
}
