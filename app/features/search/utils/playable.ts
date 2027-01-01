import type { SearchResult } from '../types/search.types';

export function isPlayable({ type }: SearchResult): boolean {
  return type === 'song' || type === 'video';
}
