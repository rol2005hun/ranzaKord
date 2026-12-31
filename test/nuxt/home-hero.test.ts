import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import HomeHero from '../../app/features/home/components/HomeHero.vue';
import { createPinia, setActivePinia } from 'pinia';
import { mockNuxtImport } from '@nuxt/test-utils/runtime';
import { ref } from 'vue';
import { useThemeStore } from '../../app/features/theme/stores/useThemeStore';

mockNuxtImport('useI18n', () => {
  return () => ({
    t: (key: string, params: Record<string, unknown>) =>
      key + (params ? JSON.stringify(params) : '')
  });
});

mockNuxtImport('useAuth', () => {
  return () => ({
    currentUser: ref({ name: 'Roland' }),
    isAuthenticated: ref(true),
    fetchUser: vi.fn()
  });
});

const mockData = ref<Array<Record<string, unknown>> | null>(null);
const mockPending = ref(true);

mockNuxtImport('useLazyFetch', () => {
  return () => ({
    data: mockData,
    pending: mockPending,
    execute: vi.fn()
  });
});

mockNuxtImport('useCookie', () => {
  return () => ref(null);
});

describe('HomeHero', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useThemeStore().setDecor('none');
    mockData.value = null;
    mockPending.value = true;
  });

  const mountHero = () => {
    return mount(HomeHero, {
      global: {
        mocks: { $t: (k: string, p: Record<string, unknown>) => k + (p ? JSON.stringify(p) : '') },
        stubs: {
          'i18n-t': {
            template: '<span><slot name="name"/></span>'
          },
          TopResultCard: true,
          TrackCard: true,
          HomeSectionSlider: { template: '<div><slot/></div>' },
          ClientOnly: { template: '<div><slot/></div>' }
        }
      }
    });
  };

  const songs = [
    { id: 'v1', title: 'Song 1', artist: 'Artist 1', type: 'song', durationSeconds: 100 },
    { id: 'v2', title: 'Song 2', artist: 'Artist 2', type: 'song', durationSeconds: 200 },
    { id: 'v3', title: 'Song 3', artist: 'Artist 3', type: 'song', durationSeconds: 300 }
  ];

  it('greets by the time of day and shows skeletons while loading', () => {
    const wrapper = mountHero();
    const greeting = wrapper.find('.home-dashboard__greeting').text();
    expect(greeting).toContain('home.dayparts.');
    expect(greeting).toContain('Roland');
    expect(wrapper.findAll('.home-dashboard__skeleton').length).toBeGreaterThan(0);
  });

  it('lists every featured track without a banner in the calm layout', () => {
    mockPending.value = false;
    mockData.value = songs;
    useThemeStore().setLayout('calm');

    const wrapper = mountHero();

    expect(wrapper.find('.home-dashboard__banner').exists()).toBe(false);
    const trackCards = wrapper.findAllComponents({ name: 'TrackCard' });
    expect(trackCards.map((card) => card.props('track').id)).toEqual(['v1', 'v2', 'v3']);
  });

  it('moves the first track into the banner in the cover layout', () => {
    mockPending.value = false;
    mockData.value = songs;
    useThemeStore().setLayout('cover');

    const wrapper = mountHero();

    expect(wrapper.find('.home-dashboard__banner-title').text()).toBe('Song 1');
    const trackCards = wrapper.findAllComponents({ name: 'TrackCard' });
    expect(trackCards.map((card) => card.props('track').id)).toEqual(['v2', 'v3']);
  });
});
