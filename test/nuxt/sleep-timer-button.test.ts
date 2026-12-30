import { afterEach, describe, it, expect } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';

import SleepTimerButton from '@/features/player/components/SleepTimerButton.vue';
import { useSleepTimer } from '@/features/player/composables/useSleepTimer';

describe('SleepTimerButton.vue', () => {
  const timer = useSleepTimer();

  afterEach(() => timer.clearTimer());

  it('starts, adjusts and turns off the timer from the dialog', async () => {
    const wrapper = await mountSuspended(SleepTimerButton, {
      global: {
        stubs: {
          AppModal: { props: ['modelValue'], template: '<div v-if="modelValue"><slot /></div>' }
        }
      }
    });
    expect(wrapper.find('.sleep-timer-modal').exists()).toBe(false);

    await wrapper.find('.sleep-timer__btn').trigger('click');
    const options = wrapper.findAll('.sleep-timer-modal__option');
    expect(options).toHaveLength(6);

    await options[2]?.trigger('click');
    expect(timer.sleepTimerMinutes.value).toBe(30);
    expect(options[2]?.attributes('aria-pressed')).toBe('true');

    await wrapper.find('.toggle__input').trigger('change');
    expect(timer.isWaitingForTrackEnd.value).toBe(true);
    expect(timer.sleepTimerMode.value).toBe('timer');

    await wrapper.find('.sleep-timer-modal__off').trigger('click');
    expect(timer.sleepTimerMode.value).toBe('off');
  });
});
