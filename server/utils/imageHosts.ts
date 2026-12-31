export const ALLOWED_IMAGE_HOSTS: ReadonlySet<string> = new Set([
  'yt3.googleusercontent.com',
  'yt4.googleusercontent.com',
  'i.ytimg.com',
  'lh3.googleusercontent.com',
  'lh4.googleusercontent.com',
  'lh5.googleusercontent.com',
  'lh6.googleusercontent.com',
  'image-cdn-ak.spotifycdn.com',
  'i.scdn.co',
  'i.imgur.com',
  'mosaic.scdn.co'
]);

export function isAllowedImageUrl(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname } = new URL(value);
  return protocol === 'https:' && ALLOWED_IMAGE_HOSTS.has(hostname);
}
