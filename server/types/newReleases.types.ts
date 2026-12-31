export interface ArtistListen {
  artist: string;
  plays: number;
}

export interface ReleaseItem {
  id?: string;
  item_type?: string;
  title?: { toString: () => string };
  year?: string;
  thumbnail?: { contents?: Array<{ url: string }> } | Array<{ url: string }>;
}

export interface ReleaseSection {
  contents?: ReleaseItem[];
}
