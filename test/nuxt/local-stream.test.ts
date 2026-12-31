import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getLocalStreamUrl,
  pauseLocalStream,
  resetLocalStreams
} from '@/features/player/utils/localStream';
import { signStreamUrl } from '@/features/player/utils/streamUrl';

const { invoke, isTauriDesktopApp } = vi.hoisted(() => ({
  invoke: vi.fn(),
  isTauriDesktopApp: vi.fn(() => true)
}));
vi.mock('@tauri-apps/api/core', async (original) => ({ ...(await original<object>()), invoke }));
vi.mock('@/utils/tauri', async (original) => ({
  ...(await original<object>()),
  isTauriDesktopApp
}));

const URL_A = 'http://kordstream.localhost/audio/aaaaaaaaaaa';

function useSystem(name: string): void {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(name);
}

describe('local streams', () => {
  beforeEach(() => {
    invoke.mockReset().mockResolvedValue(null);
    isTauriDesktopApp.mockReturnValue(true);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    useSystem('Windows NT 10.0');
    resetLocalStreams();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('uses the own computer in the Windows app', async () => {
    expect(await getLocalStreamUrl('aaaaaaaaaaa')).toBe(URL_A);
    expect(invoke).toHaveBeenCalledWith('prepare_local_stream', {
      videoId: 'aaaaaaaaaaa',
      kind: 'audio'
    });
    expect(await signStreamUrl(URL_A)).toBe(URL_A);
  });

  it('leaves browsers and other systems to the server', async () => {
    useSystem('Macintosh');
    expect(await getLocalStreamUrl('aaaaaaaaaaa')).toBeNull();
    useSystem('Windows NT 10.0');
    isTauriDesktopApp.mockReturnValue(false);
    expect(await getLocalStreamUrl('aaaaaaaaaaa')).toBeNull();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('rests a broken stream and comes back to it later', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    pauseLocalStream(URL_A);
    expect(await getLocalStreamUrl('aaaaaaaaaaa')).toBeNull();
    expect(await getLocalStreamUrl('bbbbbbbbbbb')).not.toBeNull();
    vi.setSystemTime(Date.now() + 11 * 60_000);
    expect(await getLocalStreamUrl('aaaaaaaaaaa')).toBe(URL_A);
  });

  it('stops trying after three failures in a row', async () => {
    invoke.mockRejectedValue('Refused');
    for (const id of ['a', 'b', 'c']) expect(await getLocalStreamUrl(id)).toBeNull();
    invoke.mockResolvedValue(null);
    expect(await getLocalStreamUrl('d')).toBeNull();
    expect(invoke).toHaveBeenCalledTimes(3);
  });
});
