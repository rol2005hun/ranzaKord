import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { mockNuxtImport } from '@nuxt/test-utils/runtime';

import CoverImage from '../../app/components/shared/CoverImage.vue';
import { useArtistImages } from '../../app/features/stats/composables/useArtistImages';

const fetchMock = vi.hoisted(() => vi.fn());
mockNuxtImport('$fetch', () => fetchMock);

describe('CoverImage', () => {
  const mountImage = (props: { src?: string; fallbackSrc?: string; isPending?: boolean }) =>
    mount(CoverImage, { props, slots: { default: 'A' }, global: { stubs: { AppSkeleton: true } } });

  it('shows a skeleton until the image has loaded', async () => {
    const wrapper = mountImage({ isPending: true });
    expect(wrapper.find('.cover-image__skeleton').exists()).toBe(true);

    await wrapper.setProps({ src: 'https://example.com/a.jpg', isPending: false });
    expect(wrapper.find('.cover-image__skeleton').exists()).toBe(true);

    await wrapper.find('img').trigger('load');
    expect(wrapper.find('.cover-image__skeleton').exists()).toBe(false);
    expect(wrapper.find('.cover-image__img--loaded').exists()).toBe(true);
  });

  it('shows the fallback when there is no image or it is broken', async () => {
    expect(mountImage({ src: '' }).text()).toBe('A');

    const wrapper = mountImage({ src: 'https://example.com/broken.jpg' });
    await wrapper.find('img').trigger('error');
    expect(wrapper.text()).toBe('A');
    expect(wrapper.find('img').exists()).toBe(false);
  });

  it('shows the small image when the large one is refused', async () => {
    const wrapper = mountImage({
      src: 'https://example.com/large.jpg',
      fallbackSrc: 'https://example.com/small.jpg'
    });
    await wrapper.find('img').trigger('error');
    expect(wrapper.find('img').attributes('src')).toBe('https://example.com/small.jpg');
    await wrapper.find('img').trigger('error');
    expect(wrapper.text()).toBe('A');
  });

  it('keeps trying when the image host refuses a request for a moment', async () => {
    const wrapper = mountImage({ src: 'https://lh3.googleusercontent.com/a=w120-h120' });
    await wrapper.find('img').trigger('error');
    expect(wrapper.find('img').exists()).toBe(true);
    expect(wrapper.find('.cover-image__skeleton').exists()).toBe(true);
  });
});

describe('useArtistImages', () => {
  beforeEach(() => {
    useState('stats-artist-images').value = {};
    useState('stats-artist-images-requested').value = [];
    fetchMock.mockReset();
  });

  it('shows each image as soon as it arrives', async () => {
    let finishSlow: (value: unknown[]) => void = () => undefined;
    fetchMock.mockImplementation((url: string) =>
      url.includes('Slow')
        ? new Promise((resolve) => (finishSlow = resolve))
        : Promise.resolve([{ thumbnailUrl: 'fast.jpg' }])
    );

    const { images, load } = useArtistImages();
    const loading = load(['Slow', 'Fast']);
    await flushPromises();
    expect(images.value).toEqual({ Fast: 'fast.jpg' });

    finishSlow([]);
    await loading;
    expect(images.value).toEqual({ Fast: 'fast.jpg', Slow: '' });
  });

  it('asks for every artist once but retries a failed one', async () => {
    fetchMock.mockResolvedValueOnce([{ thumbnailUrl: 'a.jpg' }]).mockRejectedValueOnce(new Error());
    const { images, load } = useArtistImages();
    await load(['A', 'B']);
    expect(images.value).toEqual({ A: 'a.jpg', B: '' });

    fetchMock.mockResolvedValueOnce([{ thumbnailUrl: 'b.jpg' }]);
    await load(['A', 'B']);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(images.value.B).toBe('b.jpg');
  });
});
