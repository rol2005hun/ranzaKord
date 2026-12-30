const GOOGLE_IMAGE_SIZE = /=(?:w\d+-h\d+|s\d+)[^/]*$/;

export function resizeImageUrl(url: string | undefined, size: number): string | undefined {
  return url?.replace(GOOGLE_IMAGE_SIZE, `=w${size}-h${size}-l90-rj`);
}
