import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime';
import AccountSettings from '@/features/settings/components/panels/AccountSettings.vue';
import type { OAuthUser } from '@/features/auth/types/auth.types';
import { ref } from 'vue';

const mockFetchUser = vi.fn();
const mockLogout = vi.fn();
const mockCurrentUser = ref<OAuthUser | null>(null);
const mockIsAuthenticated = ref(false);

const mockToastSuccess = vi.fn();
const mockToastDanger = vi.fn();

mockNuxtImport('useI18n', () => () => ({
  t: (key: string) => key,
  locale: ref('hu')
}));

mockNuxtImport('useAuth', () => () => ({
  currentUser: mockCurrentUser,
  isAuthenticated: mockIsAuthenticated,
  logout: mockLogout,
  fetchUser: mockFetchUser
}));

mockNuxtImport('useToast', () => () => ({
  success: mockToastSuccess,
  danger: mockToastDanger
}));

const mockFetch = vi.hoisted(() => vi.fn());
mockNuxtImport('$fetch', () => mockFetch);

describe('AccountSettings.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    mockCurrentUser.value = null;
    mockIsAuthenticated.value = false;
  });

  it('renders correctly when not authenticated', async () => {
    const wrapper = await mountSuspended(AccountSettings, {
      global: {
        mocks: { $t: (k: string) => k },
        stubs: {
          AppIcon: true,
          AppButton: true
        }
      }
    });

    expect(wrapper.text()).toContain('settings.account.noAccount');
  });

  it('renders account info and privacy toggles when authenticated', async () => {
    mockIsAuthenticated.value = true;
    mockCurrentUser.value = {
      sub: '123',
      hasAccess: true,
      name: 'Test User',
      email: 'test@example.com',
      picture: 'pic.jpg',
      isPublicProfile: false,
      showPlaylists: true
    };

    const wrapper = await mountSuspended(AccountSettings, {
      global: {
        mocks: { $t: (k: string) => k },
        stubs: {
          AppIcon: true,
          AppButton: true,
          AppSettingsItem: {
            template: '<div>{{ title }}{{ description }}<slot/></div>',
            props: ['title', 'description']
          },
          AppToggle: {
            template:
              '<input type="checkbox" :checked="modelValue" @change="$emit(\'update:modelValue\', $event.target.checked)" />',
            props: ['modelValue']
          }
        }
      }
    });

    expect(wrapper.text()).toContain('Test User');
    expect(wrapper.text()).toContain('test@example.com');
    expect(wrapper.text()).toContain('settings.account.privacy.title');
  });

  it('shows the rank badge on the profile picture', async () => {
    mockIsAuthenticated.value = true;
    mockCurrentUser.value = {
      sub: '123',
      hasAccess: true,
      name: 'Test User',
      email: 'test@example.com',
      picture: 'pic.jpg',
      roles: ['ranzakreator']
    };
    useAuthStore().setUser(mockCurrentUser.value);

    const wrapper = await mountSuspended(AccountSettings, {
      global: { mocks: { $t: (k: string) => k }, stubs: { AppIcon: true, AppButton: true } }
    });

    expect(wrapper.find('.account-settings__portrait .rank-badge--overlay').exists()).toBe(true);
    expect(wrapper.find('.account-settings__name .rank-badge').exists()).toBe(false);
  });

  it('calls API and shows success toast when saving privacy settings', async () => {
    mockIsAuthenticated.value = true;
    mockCurrentUser.value = {
      sub: '123',
      hasAccess: true,
      name: 'Test User',
      email: 'test@example.com',
      picture: 'pic.jpg',
      isPublicProfile: false,
      showPlaylists: true
    };

    mockFetch.mockResolvedValueOnce({ success: true });

    const wrapper = await mountSuspended(AccountSettings, {
      global: {
        mocks: { $t: (k: string) => k },
        stubs: {
          AppIcon: true,
          AppButton: true,
          AppSettingsItem: {
            template: '<div>{{ title }}{{ description }}<slot/></div>',
            props: ['title', 'description']
          },
          AppToggle: {
            template:
              '<input type="checkbox" :checked="modelValue" @change="$emit(\'update:modelValue\', $event.target.checked)" />',
            props: ['modelValue']
          }
        }
      }
    });

    const toggle = wrapper.find('input[type="checkbox"]');
    await toggle.setValue(true);

    expect(mockFetch).toHaveBeenCalledWith('/api/me/settings', {
      method: 'PATCH',
      body: {
        isPublicProfile: true,
        showPlaylists: true,
        shareActivity: true
      }
    });

    expect(mockFetchUser).toHaveBeenCalled();
    expect(mockToastSuccess).toHaveBeenCalledWith('settings.account.privacy.saveSuccess');
  });

  it('shows error toast on API failure', async () => {
    mockIsAuthenticated.value = true;
    mockCurrentUser.value = {
      sub: '123',
      hasAccess: true,
      name: 'Test User',
      email: 'test@example.com',
      picture: 'pic.jpg',
      isPublicProfile: true,
      showPlaylists: true
    };

    mockFetch.mockRejectedValueOnce(new Error('Network error'));

    const wrapper = await mountSuspended(AccountSettings, {
      global: {
        mocks: { $t: (k: string) => k },
        stubs: {
          AppIcon: true,
          AppButton: true,
          AppSettingsItem: {
            template: '<div>{{ title }}{{ description }}<slot/></div>',
            props: ['title', 'description']
          },
          AppToggle: {
            template:
              '<input type="checkbox" :checked="modelValue" @change="$emit(\'update:modelValue\', $event.target.checked)" />',
            props: ['modelValue']
          }
        }
      }
    });

    const toggle = wrapper.find('input[type="checkbox"]');
    await toggle.setValue(false);

    expect(mockFetch).toHaveBeenCalled();
    expect(mockToastDanger).toHaveBeenCalledWith('settings.account.privacy.saveError');
  });
});
