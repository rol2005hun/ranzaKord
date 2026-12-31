import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useThemeStore } from '../../app/features/theme/stores/useThemeStore';
import { normalizeAppearance } from '../../app/features/theme/utils/appearance';
import { DEFAULT_APPEARANCE } from '../../app/features/theme/constants/appearance';

import GlassBackdrop from '../../app/features/theme/components/GlassBackdrop.vue';

class LoadedImage {
  referrerPolicy = '';
  onload: (() => void) | null = null;

  set src(_: string) {
    queueMicrotask(() => this.onload?.());
  }
}

describe('Glass layout', () => {
  beforeEach(() => {
    vi.stubGlobal('Image', LoadedImage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    usePlayerStore().currentTrack = null;
    useThemeStore().applyAppearance(DEFAULT_APPEARANCE);
  });

  it('is kept when saved settings are loaded', () => {
    expect(normalizeAppearance({ ...DEFAULT_APPEARANCE, layout: 'glass' }).layout).toBe('glass');
  });

  it('fades to the cover of the new song on the other layer', async () => {
    const wrapper = await mountSuspended(GlassBackdrop);
    const getVisible = () =>
      wrapper
        .findAll('.glass-backdrop__image')
        .map((layer) => layer.classes('glass-backdrop__image--visible'));
    expect(getVisible()).toEqual([false, false]);

    const play = (videoId: string) => {
      usePlayerStore().currentTrack = {
        videoId,
        title: videoId,
        artist: 'artist',
        thumbnailUrl: `https://example.com/${videoId}.jpg`,
        durationSeconds: 180
      };
    };

    play('first');
    await vi.waitFor(() => expect(getVisible()).toEqual([true, false]));
    play('second');
    await vi.waitFor(() => expect(getVisible()).toEqual([false, true]));
  });
});
