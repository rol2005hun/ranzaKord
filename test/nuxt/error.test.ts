import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { NuxtError } from '#app';
import { mount } from '@vue/test-utils';
import ErrorPage from '../../app/error.vue';
import { mockNuxtImport } from '@nuxt/test-utils/runtime';
import { createPinia, setActivePinia } from 'pinia';
import { useThemeStore } from '../../app/features/theme/stores/useThemeStore';

const { mockClearError } = vi.hoisted(() => ({
  mockClearError: vi.fn()
}));

mockNuxtImport('useI18n', () => {
  return () => ({
    t: (key: string) => key
  });
});

mockNuxtImport('clearError', () => mockClearError);
mockNuxtImport('useHead', () => vi.fn());

describe('error.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setActivePinia(createPinia());
    const themeStore = useThemeStore();
    themeStore.themeId = 'black';
  });

  const mountError = (statusCode: number, message?: string, stack?: string) => {
    return mount(ErrorPage, {
      props: {
        error: {
          statusCode,
          message: message || '',
          stack: stack || '',
          name: 'Error',
          fatal: true
        } as unknown as NuxtError
      },
      global: {
        stubs: {
          AppIcon: true,
          AppTitlebar: true,
          AppButton: {
            template: '<button @click="$emit(\'click\')"><slot/></button>'
          }
        }
      }
    });
  };

  it('shows the record page without technical details for a 404', async () => {
    const wrapper = mountError(404);

    expect(wrapper.find('h1').text()).toBe('core.error.notFound');
    expect(wrapper.find('.error-page__log').exists()).toBe(false);
    await wrapper.findAll('button')[1]?.trigger('click');
    expect(mockClearError).toHaveBeenCalledWith({ redirect: '/search' });
  });

  it('shows the message and only the start of the stack for other errors', () => {
    const stack = ['Error: Boom', 'at a', 'at b', 'at c', 'at hidden'].join('\n');
    const wrapper = mountError(500, 'Boom', stack);

    expect(wrapper.find('h1').text()).toBe('core.error.fatalTitle');
    expect(wrapper.find('.error-page__message').text()).toBe('500 Boom');
    expect(wrapper.find('.error-page__stack').text()).toContain('at c');
    expect(wrapper.find('.error-page__stack').text()).not.toContain('at hidden');
  });

  it('copies the full details', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, userAgent: 'test', clipboard: { writeText } });
    const wrapper = mountError(500, 'Boom', 'Error: Boom\nat a\nat b\nat c\nat last');

    await wrapper.findAll('button')[1]?.trigger('click');
    expect(writeText.mock.calls[0]?.[0]).toContain('at last');
    vi.unstubAllGlobals();
  });

  it.each([404, 500])('goes home from a %i page', async (statusCode) => {
    const wrapper = mountError(statusCode);
    await wrapper.find('[data-test="home"]').trigger('click');
    expect(mockClearError).toHaveBeenCalledWith({ redirect: '/' });
  });
});
