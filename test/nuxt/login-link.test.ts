import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, describe, expect, it, vi } from 'vitest';

import LoginLink from '@/features/auth/components/LoginLink.vue';

const url = 'https://example.com/auth/login?desktop=1';

describe('LoginLink.vue', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the link and copies it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });

    const wrapper = await mountSuspended(LoginLink, { props: { url } });
    expect(wrapper.find('input').element.value).toBe(url);

    await wrapper.find('button').trigger('click');
    await vi.waitFor(() => expect(wrapper.text()).toContain('Copied'));
    expect(writeText).toHaveBeenCalledWith(url);
  });

  it('falls back to the older copy command when the clipboard is blocked', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: undefined });
    const execCommand = vi.fn().mockReturnValue(true);
    document.execCommand = execCommand;

    const wrapper = await mountSuspended(LoginLink, { props: { url } });
    await wrapper.find('button').trigger('click');

    expect(execCommand).toHaveBeenCalledWith('copy');
  });
});
