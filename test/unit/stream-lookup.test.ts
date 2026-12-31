import { describe, expect, it, vi } from 'vitest';

import {
  isClientPaused,
  isLastingRefusal,
  isRefusedLink,
  reportClientError
} from '../../server/utils/streamClientHealth';
import { sortByWins } from '../../server/utils/streamClientRanking';
import { getProbeRanges, isSameStreamFile, preferStreamFile } from '../../server/utils/streamFile';

vi.mock('../../server/models/StreamSpeedStat', () => ({ StreamSpeedStat: {} }));

const MINUTE_MS = 60_000;

describe('stream files', () => {
  it('tells apart files with another format or length', () => {
    const file = { itag: 251, contentLength: 4000 };
    expect(isSameStreamFile(file, { itag: 251, contentLength: 4000 })).toBe(true);
    expect(isSameStreamFile(file, { itag: 251 })).toBe(true);
    expect(isSameStreamFile(file, { itag: 140, contentLength: 4000 })).toBe(false);
    expect(isSameStreamFile(file, { itag: 251, contentLength: 5000 })).toBe(false);
  });

  it('tries the file that is already playing first', () => {
    const formats = [{ itag: 251 }, { itag: 140 }, { itag: 139 }];
    const itagsFor = (itag?: number): number[] =>
      preferStreamFile(formats, itag ? { itag } : undefined, (format) => format).map(
        (format) => format.itag
      );
    expect(itagsFor(140)).toEqual([140, 251, 139]);
    expect(itagsFor()).toEqual([251, 140, 139]);
  });

  it('probes the start and the end of a long file', () => {
    expect(getProbeRanges(1024, 5000)).toEqual([
      { start: 0, end: 1023 },
      { start: 4000, end: 4999 }
    ]);
    expect(getProbeRanges(1024, 500)).toEqual([{ start: 0, end: 499 }]);
    expect(getProbeRanges(1024)).toEqual([{ start: 0, end: 1023 }]);
  });
});

describe('stream clients', () => {
  it('pauses a rate limited client for ten minutes', () => {
    reportClientError('WEB', 'Request to /player failed with status code 429', 0);
    reportClientError('IOS', 'Request to /player failed with status code 400', 0);
    expect(isClientPaused('WEB', 9 * MINUTE_MS)).toBe(true);
    expect(isClientPaused('WEB', 10 * MINUTE_MS)).toBe(false);
    expect(isClientPaused('IOS', 0)).toBe(false);
  });

  it('remembers only refusals that will not change soon', () => {
    expect(isLastingRefusal(['This is a private video.', 'Timeout'])).toBe(true);
    expect(isLastingRefusal(['This video is unavailable'])).toBe(false);
    expect(isLastingRefusal(['Private video', 'Sign in to confirm you’re not a bot'])).toBe(false);
  });

  it('recognises a link that YouTube refuses', () => {
    expect(isRefusedLink('Stream fetch failed at byte 0: HTTP 403 Forbidden')).toBe(true);
    expect(isRefusedLink('Timeout fetching stream info')).toBe(false);
  });

  it('always asks visionOS first', () => {
    const specs = ['IOS', 'VISIONOS', 'WEB'].map((client) => ({ client }));
    const sorted = sortByWins(specs, new Map([['WEB', 9]]));
    expect(sorted.map(({ client }) => client)).toEqual(['VISIONOS', 'WEB', 'IOS']);
  });
});
