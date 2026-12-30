import type { SearchMood } from '../types/search.types';

export const SEARCH_MOODS: SearchMood[] = [
  { id: 'morning', color: '#a34a12' },
  { id: 'focus', color: '#1c4fa8' },
  { id: 'workout', color: '#a92716' },
  { id: 'travel', color: '#17633e' },
  { id: 'evening', color: '#3b3f7a' },
  { id: 'rainy', color: '#3f5263' },
  { id: 'party', color: '#8f2450' },
  { id: 'acoustic', color: '#6b4a1f' }
];

export const MAX_RECENT_SEARCHES = 6;
