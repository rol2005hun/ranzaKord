import type { UserRank } from '../types/rank.types';

const CREATOR_ROLES = ['ranzakreator'];
const DEVELOPER_ROLES = ['developer', 'dev'];

export function resolveUserRank(roles: string[] | null | undefined): UserRank | undefined {
  const names = (roles ?? []).map((role) => role.toLowerCase());
  if (names.some((name) => CREATOR_ROLES.includes(name))) return 'creator';
  if (names.some((name) => DEVELOPER_ROLES.includes(name))) return 'developer';
  return undefined;
}
