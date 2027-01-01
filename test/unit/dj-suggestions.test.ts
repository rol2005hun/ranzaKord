import { describe, expect, it } from 'vitest';

import { getSuggestions } from '../../app/features/dj/utils/suggestions';
import { parseTrackFeatures, parseTrackIds } from '../../server/utils/djFeaturesInput';

import type { CrateItem, TrackFeatures } from '../../app/features/dj/types/dj.types';

const live: TrackFeatures = { bpm: 120, firstBeat: 0, key: '8A', energy: 0.5, drop: 0 };

function createItem(videoId: string, features: Partial<TrackFeatures> | null): CrateItem {
  return {
    videoId,
    track: null,
    features: features && { ...live, ...features },
    match: 'unknown'
  };
}

describe('getSuggestions', () => {
  it('prefers matching keys and explains why', () => {
    const items = [
      createItem('clash', { key: '2B' }),
      createItem('close', { key: '9A', bpm: 122 }),
      createItem('same', { energy: 0.65 })
    ];
    expect(
      getSuggestions(items, live, 0, []).map(({ item, reasons }) => [item.videoId, reasons])
    ).toEqual([
      ['same', [{ id: 'sameKey' }, { id: 'louder' }]],
      ['close', [{ id: 'closeKey' }, { id: 'tempo', bpm: 2 }]],
      ['clash', [{ id: 'sameTempo' }]]
    ]);
  });

  it('skips used, unknown and far tracks and stops at three', () => {
    const items = [
      createItem('unknown', null),
      createItem('used', {}),
      createItem('far', { bpm: 98 }),
      ...['1', '2', '3', '4'].map((id) => createItem(id, {}))
    ];
    const ids = getSuggestions(items, live, 0, ['used']).map(({ item }) => item.videoId);
    expect(ids).toEqual(['1', '2', '3']);
    expect(getSuggestions(items, null, 0, [])).toEqual([]);
  });
});

describe('shared track data', () => {
  const body = { videoId: 'dQw4w9WgXcQ', ...live };

  it('keeps valid data only', () => {
    expect(parseTrackFeatures({ ...body, userId: 'me' })).toEqual(body);
  });

  it.each([
    null,
    { ...body, videoId: { $ne: '' } },
    { ...body, bpm: Number.NaN },
    { ...body, bpm: 9999 },
    { ...body, key: '13A' },
    { ...body, energy: 2 },
    { ...body, drop: '1' }
  ])('rejects invalid data %#', (invalid) => {
    expect(parseTrackFeatures(invalid)).toBeNull();
  });

  it('limits lookups', () => {
    expect(parseTrackIds({ videoIds: ['abc', { $gt: '' }, 5] })).toEqual(['abc']);
    expect(parseTrackIds({ videoIds: Array.from({ length: 1001 }, () => 'a') })).toBeNull();
    expect(parseTrackIds({ videoIds: 'abc' })).toBeNull();
  });
});
