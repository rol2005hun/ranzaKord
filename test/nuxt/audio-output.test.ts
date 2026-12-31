import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAudioOutput } from '@/features/player/composables/useAudioOutput';

const HEADPHONES = { kind: 'audiooutput', deviceId: 'h1', label: 'Headphones' };
const DEFAULT = { kind: 'audiooutput', deviceId: 'default', label: 'Default - Speakers' };
const MICROPHONE = { kind: 'audioinput', deviceId: 'm1', label: 'Microphone' };

class AudioContextMock {
  setSinkId(): Promise<void> {
    return Promise.resolve();
  }
}

describe('useAudioOutput', () => {
  const stopTrack = vi.fn();
  const setSinkId = vi.fn();
  let devices: Array<typeof HEADPHONES>;
  let onDeviceChange: () => void;

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    setSinkId.mockResolvedValue(undefined);
    devices = [{ ...DEFAULT, deviceId: '', label: '' }];
    vi.stubGlobal('AudioContext', AudioContextMock);
    Object.defineProperty(HTMLMediaElement.prototype, 'setSinkId', {
      value: setSinkId,
      configurable: true
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        enumerateDevices: () => Promise.resolve(devices),
        getUserMedia: () => {
          devices = [DEFAULT, HEADPHONES, MICROPHONE];
          return Promise.resolve({ getTracks: () => [{ stop: stopTrack }] });
        },
        addEventListener: (_: string, listener: () => void) => {
          onDeviceChange = listener;
        }
      }
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(HTMLMediaElement.prototype, 'setSinkId');
  });

  it('asks once, stops the microphone and lists only real outputs', async () => {
    const output = useAudioOutput();
    output.start();
    await vi.waitFor(() => expect(output.needsPermission.value).toBe(true));

    await output.askForNames();
    expect(stopTrack).toHaveBeenCalledOnce();
    expect(output.needsPermission.value).toBe(false);
    expect(output.outputs.value).toEqual([{ id: 'h1', name: 'Headphones' }]);
  });

  it('falls back to the default while the chosen device is away', async () => {
    usePlayer().bindAudio(new Audio(), new Audio());
    const output = useAudioOutput();
    output.start();
    await output.askForNames();
    await output.select('h1');
    expect(setSinkId).toHaveBeenLastCalledWith('h1');

    devices = [DEFAULT];
    onDeviceChange();
    await vi.waitFor(() => expect(setSinkId).toHaveBeenLastCalledWith(''));
    expect(output.activeId.value).toBe('');

    devices = [DEFAULT, HEADPHONES];
    onDeviceChange();
    await vi.waitFor(() => expect(setSinkId).toHaveBeenLastCalledWith('h1'));
  });

  it('keeps the chosen device when the player gets new audio elements', async () => {
    const player = usePlayer();
    player.bindAudio(new Audio(), new Audio());
    useAudioOutput().start();
    const settings = useAudioOutput();
    await settings.askForNames();
    await settings.select('h1');

    setSinkId.mockClear();
    player.bindAudio(new Audio(), new Audio());
    await vi.waitFor(() => expect(setSinkId).toHaveBeenCalled());
    expect(new Set(setSinkId.mock.calls.flat())).toEqual(new Set(['h1']));
  });

  it('stays hidden where the output cannot be changed', () => {
    vi.stubGlobal('AudioContext', vi.fn());
    const output = useAudioOutput();
    output.start();
    expect(output.isSupported.value).toBe(false);
  });
});
