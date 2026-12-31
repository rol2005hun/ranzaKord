import type { ComputedRef, Ref } from 'vue';

export interface PlaylistSummary {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  trackCount: number;
  trackIds: string[];
  createdAt: string;
  updatedAt: string;
  isPublic?: boolean;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  artists?: PlaylistTrackArtist[];
  thumbnailUrl?: string | null;
  durationSeconds: number;
  plays?: string;
  isPlaying?: boolean;
}

export interface PlaylistTrackArtist {
  name: string;
  channelId?: string;
}

export interface UserProfileMin {
  sub: string;
  name: string;
  picture: string;
}

export interface PlaylistCollaborator extends UserProfileMin {
  addedCount?: number;
}

export interface UserSearchResult extends UserProfileMin {
  isFollowed?: boolean;
}

export interface PlaylistTrack {
  videoId: string;
  title: string;
  artist: string;
  artistId?: string;
  artists?: PlaylistTrackArtist[];
  thumbnailUrl: string;
  durationMs: number;
  addedAt: string;
  addedBy?: UserProfileMin | string;
}

export interface PlaylistDetail extends PlaylistSummary {
  description: string;
  tracks: PlaylistTrack[];
  isPublic?: boolean;
  ownerId?: string;
  owner?: UserProfileMin;
  collaborators?: PlaylistCollaborator[];
}

export interface PlaylistDetailQuery {
  limit?: number;
  offset?: number;
  sortBy?: string;
  sortOrder?: string;
  search?: string;
}

export interface CreatePlaylistPayload {
  name: string;
  description: string;
  imageUrl: string;
  isPublic?: boolean;
}

export interface FailedTrack {
  title: string;
  artist: string;
  thumbnailUrl?: string;
}

export interface SkippedTrackEntry {
  incoming: { title: string; artist: string; thumbnailUrl?: string; videoId?: string };
  existing: { title: string; artist: string; thumbnailUrl?: string; videoId?: string };
}

export interface SuccessTrack {
  title: string;
  artist: string;
  thumbnailUrl?: string;
}

export interface ImportSource {
  name: string;
  imageUrl: string;
}

export interface ImportResult {
  success: number;
  failed: number;
  skipped: number;
  alreadyExists: number;
  successTracks: SuccessTrack[];
  failedTracks: FailedTrack[];
  skippedTracks: SkippedTrackEntry[];
  alreadyExistsTracks: SkippedTrackEntry[];
  isTruncated?: boolean;
}

export interface VirtualPlaylistVisibleItem {
  index: number;
  track: PlaylistTrack | null;
}

export interface UseVirtualPlaylistOptions {
  trackCount: Ref<number>;
  fetchChunk: (offset: number, limit: number) => Promise<PlaylistTrack[]>;
  chunkSize?: number;
  itemHeight?: number;
  debounceMs?: number;
}

export interface UseVirtualPlaylistReturn {
  virtualTracks: Ref<(PlaylistTrack | null)[]>;
  containerRef: Ref<HTMLElement | null>;
  visibleItems: ComputedRef<VirtualPlaylistVisibleItem[]>;
  totalHeight: ComputedRef<number>;
  offsetY: ComputedRef<number>;
  onScroll: (event: Event) => void;
  resetVirtualChunks: () => void;
  isLoadingChunk: Ref<boolean>;
  scrollTop: Ref<number>;
  visibleCount: Ref<number>;
  overscan: number;
}

export type ImportListId = 'success' | 'already' | 'skipped' | 'failed';

export type ImportDuplicateKind = 'skipped' | 'alreadyExists';

export interface ImportListItem {
  title: string;
  artist: string;
  thumbnailUrl?: string;
  duplicate?: SkippedTrackEntry;
}

export interface ImportList {
  id: ImportListId;
  icon: string;
  label: string;
  items: ImportListItem[];
}

export interface ImportDuplicateDetail {
  entry: SkippedTrackEntry;
  kind: ImportDuplicateKind;
}
