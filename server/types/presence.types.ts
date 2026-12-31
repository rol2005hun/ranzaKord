import type { FriendInvite } from '#shared/types/friends.types';
import type { RoomTrack } from '#shared/types/room.types';

export interface PresenceRecord {
  track: RoomTrack;
  isPlaying: boolean;
  updatedAt: number;
}

export interface StoredInvite extends FriendInvite {
  createdAt: number;
}

export interface FriendSource {
  sub: string;
  name: string;
  picture?: string;
  roles?: string[];
  shareActivity?: boolean;
  lastPlayback?: {
    videoId?: string;
    title?: string;
    artist?: string;
    thumbnailUrl?: string;
    durationSeconds?: number;
    updatedAt?: Date;
  };
}
