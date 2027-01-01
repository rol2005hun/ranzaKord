import { describe, expect, it } from 'vitest';

import { getChannelVideos } from '../../server/utils/channelVideos';

const video = { id: 'v1', title: 'Remix', subtitle: 'Uploader • 1.2K views', thumbnail: [] };

describe('getChannelVideos', () => {
  it('lists only what the channel uploaded', () => {
    const sections = [
      { title: 'Videos on repeat', contents: [{ ...video, id: 'other' }] },
      { header: { title: 'Videos' }, contents: [video, { title: 'No id' }] }
    ];
    expect(getChannelVideos(sections, 'Uploader', 'UC1')).toEqual([
      expect.objectContaining({
        id: 'v1',
        type: 'video',
        artist: 'Uploader',
        artistId: 'UC1',
        plays: '1.2K views'
      })
    ]);
  });

  it('copes with a channel without videos', () => {
    expect(getChannelVideos([], 'Uploader', 'UC1')).toEqual([]);
  });
});
