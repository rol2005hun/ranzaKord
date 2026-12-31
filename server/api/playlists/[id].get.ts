import mongoose from 'mongoose';
import type { H3Event } from 'h3';

import { PlaylistModel, type IPlaylistItem } from '../../models/Playlist';
import { UserModel } from '../../models/User';
import { useAppSession } from '../../utils/session';

import type { ServerSession } from '../../types/auth.server.types';
import type { LoadedPlaylist, PlaylistPage } from '../../types/playlist.server.types';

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
  addedCount: number;
}

export interface PlaylistTrackResponse {
  videoId: string;
  title: string;
  artist: string;
  artistId?: string;
  artists?: PlaylistTrackArtist[];
  thumbnailUrl: string;
  durationMs: number;
  addedAt: string;
  addedBy?: UserProfileMin;
}

export interface PlaylistDetailResponse {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  tracks: PlaylistTrackResponse[];
  trackCount: number;
  trackIds: string[];
  createdAt: string;
  updatedAt: string;
  isPublic?: boolean;
  owner?: UserProfileMin;
  collaborators?: PlaylistCollaborator[];
  ownerId?: string;
}

function parseNonNegativeInteger(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 0 ? value : undefined;
  }

  if (typeof value === 'string') {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
  }

  if (Array.isArray(value)) {
    return parseNonNegativeInteger(value[0]);
  }

  return undefined;
}

async function loadPlaylist(id: string, page?: PlaylistPage): Promise<LoadedPlaylist | null> {
  if (!page) {
    const playlist = await PlaylistModel.findOne({ _id: id }).lean();
    return (
      playlist && {
        ...playlist,
        trackCount: playlist.items.length,
        contributors: playlist.items.flatMap(({ addedBy }) => addedBy ?? [])
      }
    );
  }

  const [playlist] = await PlaylistModel.aggregate<LoadedPlaylist>([
    { $match: { _id: new mongoose.Types.ObjectId(id) } },
    {
      $set: {
        trackCount: { $size: '$items' },
        contributors: '$items.addedBy',
        items: { $slice: ['$items', page.offset, page.limit] }
      }
    }
  ]);
  return playlist ?? null;
}

function resolvePlaylistId(event: H3Event): string | undefined {
  return getRouterParam(event, 'id') ?? event.context.params?.id;
}

export default defineEventHandler(async (event): Promise<PlaylistDetailResponse> => {
  const session = await useAppSession(event);
  const sessionData = session.data as Partial<ServerSession>;
  const { t } = useServerTranslation(event);

  if (!sessionData.accessToken || !sessionData.user) {
    throw createError({ statusCode: 401, message: t('core.errors.unauthorized') });
  }

  const id = resolvePlaylistId(event);
  if (!id) throw createError({ statusCode: 400, message: t('playlists.errors.missingId') });

  if (!mongoose.isValidObjectId(id)) {
    throw createError({ statusCode: 404, message: t('playlists.errors.notFound') });
  }

  const query = getQuery(event);
  const offsetValue = query.offset as unknown;
  const limitValue = query.limit as unknown;
  const offset = parseNonNegativeInteger(offsetValue) ?? 0;
  const limit = parseNonNegativeInteger(limitValue);

  const sortBy = query.sortBy as string;
  const sortOrder = (query.sortOrder as string) || 'asc';
  const search = query.search as string;

  const page = limit && !search && !sortBy ? { offset, limit } : undefined;
  const playlist = await loadPlaylist(id, page);

  if (!playlist) {
    throw createError({ statusCode: 404, message: t('playlists.errors.notFound') });
  }

  const isOwner = playlist.userId === sessionData.user.sub;
  const isCollaborator = playlist.collaborators?.includes(sessionData.user.sub);
  const isPublic = playlist.isPublic !== false;

  if (!isOwner && !isCollaborator && !isPublic) {
    throw createError({ statusCode: 403, message: t('core.errors.unauthorized') });
  }

  let filteredItems = playlist.items;

  function normalizeText(text: string): string {
    return text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  if (search) {
    const searchLower = normalizeText(search);
    filteredItems = playlist.items.filter((item: IPlaylistItem) => {
      const matchTitle = item.title && normalizeText(item.title).includes(searchLower);
      const matchArtist = item.artist && normalizeText(item.artist).includes(searchLower);
      return matchTitle || matchArtist;
    });
  }

  if (sortBy) {
    filteredItems.sort((a: IPlaylistItem, b: IPlaylistItem) => {
      let comparison = 0;
      if (sortBy === 'title') {
        comparison = a.title.localeCompare(b.title, 'hu-HU');
      } else if (sortBy === 'duration') {
        comparison = a.durationMs - b.durationMs;
      } else if (sortBy === 'date') {
        const timeA = new Date(a.addedAt).getTime();
        const timeB = new Date(b.addedAt).getTime();
        comparison = timeA - timeB;
      }
      return sortOrder === 'desc' ? -comparison : comparison;
    });
  }

  const tracks =
    typeof limit === 'number' && !page
      ? filteredItems.slice(offset, offset + limit)
      : filteredItems;

  const addedBySubs = Array.from(
    new Set([
      ...tracks.map((t: IPlaylistItem) => t.addedBy).filter((sub): sub is string => !!sub),
      ...(playlist.collaborators || []),
      playlist.userId
    ])
  );
  const users =
    addedBySubs.length > 0
      ? await UserModel.find({ sub: { $in: addedBySubs } })
          .select('sub name picture')
          .lean()
      : [];

  const userMap = new Map(
    users.map((u) => [u.sub, { sub: u.sub, name: u.name, picture: u.picture || '' }])
  );

  const addedCounts = new Map<string, number>();
  for (const contributor of playlist.contributors) {
    addedCounts.set(contributor, (addedCounts.get(contributor) ?? 0) + 1);
  }

  return {
    id: (playlist._id as { toString(): string }).toString(),
    name: playlist.name,
    description: playlist.description || '',
    imageUrl: playlist.imageUrl || '',
    tracks: tracks.map((item: IPlaylistItem) => ({
      videoId: item.videoId,
      title: item.title,
      artist: item.artist,
      artistId: item.artistId,
      artists: item.artists ?? [],
      thumbnailUrl: item.thumbnailUrl,
      durationMs: item.durationMs,
      addedAt: item.addedAt.toISOString(),
      addedBy: item.addedBy ? userMap.get(item.addedBy) : undefined
    })),
    trackCount: page ? playlist.trackCount : filteredItems.length,
    trackIds: typeof limit === 'number' ? [] : filteredItems.map((i: IPlaylistItem) => i.videoId),
    createdAt: playlist.createdAt.toISOString(),
    updatedAt: playlist.updatedAt.toISOString(),
    isPublic: playlist.isPublic !== false,
    collaborators: (playlist.collaborators || [])
      .map((sub) => userMap.get(sub))
      .filter((u): u is UserProfileMin => !!u)
      .map((u) => ({ ...u, addedCount: addedCounts.get(u.sub) ?? 0 })),
    owner: userMap.get(playlist.userId),
    ownerId: playlist.userId
  };
});
