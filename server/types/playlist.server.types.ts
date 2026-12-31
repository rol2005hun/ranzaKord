import type { IPlaylistItem } from '../models/Playlist';
import type { Types } from 'mongoose';

export interface PlaylistPage {
  offset: number;
  limit: number;
}

export interface LoadedPlaylist {
  _id: Types.ObjectId;
  userId: string;
  name: string;
  description: string;
  imageUrl: string;
  isPublic?: boolean;
  collaborators?: string[];
  items: IPlaylistItem[];
  trackCount: number;
  contributors: string[];
  createdAt: Date;
  updatedAt: Date;
}
