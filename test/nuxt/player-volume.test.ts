import { describe, it, expect, afterEach } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';

import PlayerBar from '@/features/player/components/PlayerBar.vue';

const initialWidth = window.innerWidth;

function setWidth(width: number): void {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
}

describe('PlayerBar volume', () => {
  afterEach(() => setWidth(initialWidth));

  it('opens the slider on the first tap and mutes on the second on tablets', async () => {
    setWidth(900);
    const wrapper = await mountSuspended(PlayerBar);
    const store = usePlayerStore();
    store.volume = 0.6;
    const button = wrapper.find('.player-bar__volume-btn');

    await button.trigger('pointerdown', { pointerType: 'touch' });
    await button.trigger('click');
    expect(wrapper.find('.player-bar__volume--open').exists()).toBe(true);
    expect(store.volume).toBe(0.6);

    await button.trigger('pointerdown', { pointerType: 'touch' });
    await button.trigger('click');
    expect(store.volume).toBe(0);
  });

  it('mutes right away with a mouse', async () => {
    setWidth(900);
    const wrapper = await mountSuspended(PlayerBar);
    const store = usePlayerStore();
    store.volume = 0.6;
    const button = wrapper.find('.player-bar__volume-btn');

    await button.trigger('pointerdown', { pointerType: 'mouse' });
    await button.trigger('click');
    expect(store.volume).toBe(0);
  });
});
