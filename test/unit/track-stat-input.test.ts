import { describe, expect, it } from 'vitest';

import {
  limitListening,
  mergeTrackMetadata,
  parseTrackStat
} from '../../server/utils/trackStatInput';

const COVER = 'https://i.ytimg.com/vi/abc/default.jpg';
const body = {
  trackId: 'dQw4w9WgXcQ',
  title: 'Song',
  artist: 'Artist',
  thumbnailUrl: COVER,
  durationSeconds: 200,
  listeningSeconds: 150.4,
  skipped: false,
  source: 'album',
  mode: 'lyrics',
  device: 'desktop',
  effects: ['eq']
};

describe('parseTrackStat', () => {
  it('keeps a valid report', () => {
    expect(parseTrackStat(body)).toEqual({ ...body, listeningSeconds: 150 });
  });

  it.each([
    null,
    'text',
    { ...body, trackId: { $ne: '' } },
    { ...body, trackId: '../etc' },
    { ...body, listeningSeconds: '100' },
    { ...body, listeningSeconds: Number.NaN }
  ])('rejects the invalid report %#', (invalid) => {
    expect(parseTrackStat(invalid)).toBeNull();
  });

  it('replaces unusable values', () => {
    const parsed = parseTrackStat({
      ...body,
      title: { $set: 1 },
      thumbnailUrl: 'https://example.com/a.jpg',
      durationSeconds: 1e12,
      listeningSeconds: -5,
      source: 'unknown',
      effects: [1, 'eq']
    });
    expect(parsed).toMatchObject({
      title: '',
      thumbnailUrl: '',
      durationSeconds: 86_400,
      listeningSeconds: 0,
      source: 'direct',
      effects: ['eq']
    });
  });
});

describe('mergeTrackMetadata', () => {
  const stored = { title: 'Song', artist: 'Artist', thumbnailUrl: COVER, durationSeconds: 200 };

  it('does not let a report rename a known song', () => {
    const incoming = { title: 'Fake', artist: '', thumbnailUrl: '', durationSeconds: 86_400 };
    expect(mergeTrackMetadata(stored, incoming)).toEqual(stored);
  });

  it('fills in what is missing', () => {
    expect(mergeTrackMetadata({ title: '', durationSeconds: 0 }, stored)).toEqual(stored);
    expect(mergeTrackMetadata(null, stored)).toEqual(stored);
  });
});

describe('limitListening', () => {
  it('accepts normal listening, also at double speed', () => {
    expect(limitListening('normal', 200, 0)).toBe(200);
    expect(limitListening('normal', 200, 100_000)).toBe(200);
  });

  it('does not count a flood of reports as plays', () => {
    limitListening('flood', 200, 0);
    expect(limitListening('flood', 200, 0)).toBe(15);
    expect(limitListening('flood', 200, 1000)).toBe(17);
  });
});
