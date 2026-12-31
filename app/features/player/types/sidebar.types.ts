export type SidebarMode = 'info' | 'lyrics' | 'queue' | 'room' | 'friends';

export interface LyricLine {
  time: number;
  text: string;
  translatedText?: string;
}

export interface LyricsCardContent {
  lines: string[];
  title: string;
  artist: string;
  thumbnailUrl: string;
  brand: string;
}

export interface LyricsData {
  synced: LyricLine[] | null;
  plain: string | null;
  translatedPlain?: string | null;
  trackId: string;
}
