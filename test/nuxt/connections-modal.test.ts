import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';

import ConnectionsModal from '@/features/profile/components/ConnectionsModal.vue';

const { mockFetch } = vi.hoisted(() => ({ mockFetch: vi.fn() }));
mockNuxtImport('$fetch', () => mockFetch);

describe('ConnectionsModal.vue', () => {
  beforeEach(() => mockFetch.mockReset());

  it('follows and unfollows people from the list', async () => {
    mockFetch.mockResolvedValueOnce({
      users: [{ sub: 'a', name: 'Hanna', picture: '', isFollowed: false }],
      anonymousCount: 2
    });
    const wrapper = await mountSuspended(ConnectionsModal, {
      props: { modelValue: false, userId: 'me', type: 'followers' },
      global: {
        stubs: {
          AppModal: { props: ['modelValue'], template: '<div v-if="modelValue"><slot /></div>' }
        }
      }
    });
    await wrapper.setProps({ modelValue: true });
    await flushPromises();
    expect(wrapper.text()).toContain('Hanna');
    expect(wrapper.find('.connections-modal__note').text()).toContain('2');

    mockFetch.mockResolvedValue({ success: true });
    await wrapper.find('.connections-modal__follow').trigger('click');
    await flushPromises();
    expect(mockFetch).toHaveBeenLastCalledWith(
      '/api/user/follow',
      expect.objectContaining({ body: { action: 'follow', targetSub: 'a' } })
    );
    await wrapper.find('.connections-modal__follow').trigger('click');
    await flushPromises();
    expect(wrapper.emitted('followChanged')).toEqual([[true], [false]]);
  });
});
