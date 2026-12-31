import type { UserRank } from './rank.types';
import type { RoomTrack, RoomUser } from './room.types';

export interface FriendActivity {
  track: RoomTrack;
  isPlaying: boolean;
  updatedAt: number;
}

export interface FriendRoom {
  code: string;
  isFull: boolean;
}

export interface Friend extends RoomUser {
  rank?: UserRank;
  activity: FriendActivity | null;
  room: FriendRoom | null;
}

export interface FriendInvite {
  id: string;
  code: string;
  from: RoomUser;
}

export interface PresenceReport {
  track: RoomTrack | null;
  isPlaying: boolean;
}

export interface PresenceResponse {
  invites: FriendInvite[];
}
