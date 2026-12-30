import { describe, expect, it } from 'vitest';

import { findBestTrackMatch } from '../../app/utils/trackMatching';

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
