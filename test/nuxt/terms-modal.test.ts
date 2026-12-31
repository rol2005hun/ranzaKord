import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';

import TermsModal from '../../app/features/auth/components/TermsModal.vue';

describe('TermsModal.vue', () => {
  it('shows every section and accepts the terms', async () => {
    const wrapper = mount(TermsModal, {
      props: { modelValue: true },
      global: {
        stubs: {
          AppModal: { template: '<div><slot /><slot name="footer" /></div>' },
          AppButton: { template: '<button><slot /></button>' }
        },
        mocks: { $t: (key: string) => key }
      }
    });

    expect(wrapper.findAll('.terms-modal__section')).toHaveLength(4);
    await wrapper.find('.terms-modal__accept').trigger('click');
    expect(wrapper.emitted('accept')).toHaveLength(1);
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]]);
  });
});
