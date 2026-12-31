import { mountSuspended } from '@nuxt/test-utils/runtime';
import { beforeEach, describe, expect, it } from 'vitest';

import AudioSettings from '@/features/settings/components/panels/AudioSettings.vue';

const FLAT = Array(10).fill(0);

describe('AudioSettings equalizer', () => {
  beforeEach(() => {
    usePlayerStore().$patch({ eqEnabled: true, eqPreset: 'default', eqBands: [...FLAT] });
  });

  async function openPresets() {
    const wrapper = await mountSuspended(AudioSettings);
    await wrapper.find('.audio-settings__preset .select-container').trigger('click');
    return wrapper;
  }

  it('applies the preset chosen from the list', async () => {
    const wrapper = await openPresets();
    await wrapper.findAll('.audio-settings__preset .select-option').at(-1)?.trigger('click');
    const store = usePlayerStore();
    expect(store.eqPreset).toBe('rock');
    expect(store.eqBands).toEqual([4, 3, 1, -1, -2, -1, 1, 2, 3, 4]);
  });

  it('shows a switched off equalizer as flat and starts from flat', async () => {
    const store = usePlayerStore();
    store.$patch({
      eqEnabled: false,
      eqPreset: 'rock',
      eqBands: [4, 3, 1, -1, -2, -1, 1, 2, 3, 4]
    });
    const wrapper = await openPresets();
    const options = wrapper.findAll('.audio-settings__preset .select-option');
    expect(options.map((option) => option.attributes('aria-selected')).indexOf('true')).toBe(1);

    await wrapper.find('.audio-settings__input').setValue(5);
    expect(store.eqEnabled).toBe(true);
    expect(store.eqPreset).toBe('custom');
    expect(store.eqBands).toEqual([5, ...FLAT.slice(1)]);
  });
});
