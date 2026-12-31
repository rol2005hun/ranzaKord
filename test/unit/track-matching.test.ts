import { describe, expect, it } from 'vitest';

import {
  findBestTrackMatch,
  isUnwantedVersion,
  findBestVideoMatch
} from '../../app/utils/trackMatching';

describe('findBestTrackMatch', () => {
  it('rejects a different song by the same artist', () => {
    const wanted = { title: 'Tűzoltó dal', artist: 'Kárpátia', durationSeconds: 191 };
    const other = { title: 'Menetel a század', artist: 'Kárpátia', durationSeconds: 223 };

    expect(findBestTrackMatch(wanted, [other])).toBeNull();
  });

  it('rejects a cover by another artist even when the length is identical', () => {
    const wanted = { title: 'Toca Toca', artist: 'Fly Project', durationSeconds: 166 };
    const cover = { title: 'Toca Toca', artist: 'Dancefloor Magic', durationSeconds: 166 };

    expect(findBestTrackMatch(wanted, [cover])).toBeNull();
  });

  it('prefers the version with the matching length', () => {
    const wanted = { title: 'yukata', artist: 'Azahriah', durationSeconds: 132 };
    const live = { title: 'Yukata (Live)', artist: 'Azahriah', durationSeconds: 324 };
    const studio = { title: 'yukata', artist: 'Azahriah', durationSeconds: 133 };

    expect(findBestTrackMatch(wanted, [live, studio])).toBe(studio);
  });

  it('accepts accent, suffix, and artist list differences', () => {
    const wanted = {
      title: 'Mielőtt elmegyek - Remastered 2009',
      artist: 'Bikini, Vendég',
      durationSeconds: 262
    };
    const found = { title: 'Mielott elmegyek', artist: 'Bikini', durationSeconds: 263 };

    expect(findBestTrackMatch(wanted, [found])).toBe(found);
  });

  it('matches titles written in other scripts', () => {
    const wanted = { title: 'Кукушка', artist: 'Кино' };
    const found = { title: 'Кукушка', artist: 'Кино' };

    expect(findBestTrackMatch(wanted, [found])).toBe(found);
  });
});

describe('findBestVideoMatch', () => {
  const wanted = { title: 'Szerelemvonat', artist: 'Demjén Ferenc', durationSeconds: 257 };

  it('prefers the upload from the artist channel', () => {
    const fan = { title: 'Demjén Ferenc Szerelemvonat', artist: 'fan99', durationSeconds: 257 };
    const official = { title: 'Szerelemvonat', artist: 'Ferenc Demjén', durationSeconds: 256 };

    expect(findBestVideoMatch(wanted, [fan, official])).toBe(official);
  });

  it('accepts another channel only with the same length and both names in the title', () => {
    const fan = { title: 'Demjén Ferenc - Szerelemvonat', artist: 'fan99', durationSeconds: 256 };
    const shorter = { ...fan, durationSeconds: 246 };

    expect(findBestVideoMatch(wanted, [fan])).toBe(fan);
    expect(findBestVideoMatch(wanted, [shorter])).toBeNull();
  });

  it('rejects concerts, covers, and much longer cuts', () => {
    const official = { title: 'Szerelemvonat', artist: 'Ferenc Demjén', durationSeconds: 366 };
    const live = { title: 'Szerelemvonat (Live)', artist: 'Ferenc Demjén', durationSeconds: 257 };
    const cover = {
      title: 'Demjén Ferenc - Szerelemvonat (cover)',
      artist: 'fan99',
      durationSeconds: 257
    };

    expect(findBestVideoMatch(wanted, [official, live, cover])).toBeNull();
  });
});

describe('isUnwantedVersion', () => {
  const wanted = { title: 'Light It Up', artist: 'Major Lazer', durationSeconds: 167 };

  it.each([
    ['Light It Up (Remix)', 166, false],
    ['Light It Up (Live)', 210, true],
    ['Light It Up', 210, false]
  ])('judges %s with %i seconds', (title, durationSeconds, expected) => {
    expect(isUnwantedVersion(wanted, { ...wanted, title, durationSeconds })).toBe(expected);
  });
});
