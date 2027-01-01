import type { SearchResult } from '../../app/features/search/types/search.types';
import type { ChannelSection, ChannelVideoItem } from '../types/channel.types';

const OWN_VIDEOS = /^(videos|videók)$/i;
const VIEWS = /\b(views?|megtekintés)\b/i;

export function getChannelVideos(
  sections: unknown[],
  channelName: string,
  channelId: string
): SearchResult[] {
  const section = (sections as ChannelSection[]).find(({ title, header }) =>
    OWN_VIDEOS.test((title ?? header?.title)?.toString() ?? '')
  );
  return ((section?.contents ?? []) as ChannelVideoItem[]).flatMap(
    ({ id, title, subtitle, thumbnail }) => {
      if (!id || !title) return [];
      const details = subtitle?.toString().split('•') ?? [];
      return {
        id,
        type: 'video' as const,
        title: title.toString(),
        artist: channelName,
        artistId: channelId,
        thumbnailUrl: thumbnail?.[0]?.url ?? '',
        plays: details.find((detail) => VIEWS.test(detail))?.trim()
      };
    }
  );
}
