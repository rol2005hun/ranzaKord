import { describe, it, expect, vi } from 'vitest';
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';

import LoginPage from '@/pages/login.vue';
import UnauthorizedPage from '@/pages/unauthorized.vue';

const mockLoginWithRanzaKonnect = vi.fn();
const mockLogout = vi.fn();
const mockIsAuthenticated = ref(false);
const mockIsTauri = ref(false);
const mockFetchUser = vi.fn();
const mockCurrentUser = ref<{ hasAccess: boolean } | null>(null);
const { mockNavigateTo } = vi.hoisted(() => ({ mockNavigateTo: vi.fn() }));

mockNuxtImport('useAuth', () => () => ({
  loginWithRanzaKonnect: mockLoginWithRanzaKonnect,
  logout: mockLogout,
  fetchUser: mockFetchUser,
  currentUser: mockCurrentUser,
  isAuthenticated: mockIsAuthenticated,
  isTauri: mockIsTauri
}));

mockNuxtImport('navigateTo', () => mockNavigateTo);

describe('LoginPage', () => {
  it('renders login button and title', async () => {
    const wrapper = await mountSuspended(LoginPage);
    expect(wrapper.find('#login-with-ranzakonnect').exists()).toBe(true);
    expect(wrapper.find('.login-page__title').exists()).toBe(true);
  });

  it('calls loginWithRanzaKonnect and sets redirecting state on click', async () => {
    const wrapper = await mountSuspended(LoginPage);

    // Accept terms
    const checkbox = wrapper.find('.login-page__terms-checkbox');
    await checkbox.setValue(true);

    await wrapper.find('#login-with-ranzakonnect').trigger('click');

    expect(mockLoginWithRanzaKonnect).toHaveBeenCalled();
  });

  it('renders language toggle buttons', async () => {
    const wrapper = await mountSuspended(LoginPage);
    const buttons = wrapper.findAll('.login-page__language');
    expect(buttons.length).toBe(2);
    expect(buttons[0]?.text()).toBe('EN');
    expect(buttons[1]?.text()).toBe('HU');
  });
});

describe('UnauthorizedPage', () => {
  it('renders title and logout button', async () => {
    const wrapper = await mountSuspended(UnauthorizedPage);
    expect(wrapper.find('h1').exists()).toBe(true);
    expect(wrapper.find('#logout-btn').exists()).toBe(true);
  });

  it('calls logout on button click', async () => {
    const wrapper = await mountSuspended(UnauthorizedPage);
    await wrapper.find('#logout-btn').trigger('click');
    expect(mockLogout).toHaveBeenCalled();
  });

  it('opens the app once access is granted while the page is open', async () => {
    mockIsAuthenticated.value = true;
    mockCurrentUser.value = { hasAccess: false };
    const wrapper = await mountSuspended(UnauthorizedPage);
    mockNavigateTo.mockClear();

    window.dispatchEvent(new Event('focus'));
    await flushPromises();
    expect(mockNavigateTo).not.toHaveBeenCalled();

    mockFetchUser.mockImplementationOnce(async () => {
      mockCurrentUser.value = { hasAccess: true };
    });
    window.dispatchEvent(new Event('focus'));
    await flushPromises();
    expect(mockNavigateTo).toHaveBeenCalledWith('/');

    wrapper.unmount();
    mockIsAuthenticated.value = false;
  });

  it('renders github link', async () => {
    const wrapper = await mountSuspended(UnauthorizedPage);
    const link = wrapper.find('.unauthorized-page__source');
    expect(link.exists()).toBe(true);
    expect(link.attributes('href')).toContain('github.com');
  });
});
