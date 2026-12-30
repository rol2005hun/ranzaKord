import type { PlaylistSummary } from '../../playlists/types/playlists.types';
import type { UserRank } from '#shared/types/rank.types';

export interface UserProfileInfo {
  sub: string;
  name: string;
  picture: string;
  isPublicProfile: boolean;
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  rank?: UserRank;
}

export interface UserProfileResponse {
  profile: UserProfileInfo;
  playlists: PlaylistSummary[];
}

export type ConnectionType = 'followers' | 'following';

export interface UserConnection {
  sub: string;
  name: string;
  picture: string;
  rank?: UserRank;
  isFollowed?: boolean;
}

export interface UserConnectionsResponse {
  users: UserConnection[];
  anonymousCount: number;
}
