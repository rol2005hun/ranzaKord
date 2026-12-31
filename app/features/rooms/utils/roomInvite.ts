const INVITE_LIFETIME_SECONDS = 900;

export const ROOM_INVITE_COOKIE = 'room_invite';

export function saveRoomInvite(path: string): void {
  if (!path.startsWith('/room/')) return;
  document.cookie = `${ROOM_INVITE_COOKIE}=${encodeURIComponent(path)};path=/;max-age=${INVITE_LIFETIME_SECONDS}`;
}
