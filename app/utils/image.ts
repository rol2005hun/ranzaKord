const GOOGLE_IMAGE_SIZE = /=(?:w\d+-h\d+|s\d+)[^/]*$/;

export const IMAGE_SIZE = { thumb: 120, card: 480, cover: 720 } as const;

export function resizeImageUrl(url: string | null | undefined, size: number): string | undefined {
  return url?.replace(GOOGLE_IMAGE_SIZE, `=w${size}-h${size}-l90-rj`);
}
