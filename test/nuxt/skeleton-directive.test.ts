import { describe, expect, it } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { defineComponent, h, resolveDirective, withDirectives } from 'vue';

const Cover = defineComponent({
  props: { src: { type: String, required: true } },
  setup(props) {
    return () => {
      const skeleton = resolveDirective('skeleton');
      return skeleton ? withDirectives(h('img', { src: props.src }), [[skeleton]]) : h('i');
    };
  }
});

function setComplete(element: Element, isComplete: boolean): void {
  Object.defineProperty(element, 'complete', { configurable: true, value: isComplete });
}

describe('v-skeleton on an image', () => {
  it.each(['load', 'error'])('is removed on %s and comes back for a new source', async (event) => {
    const wrapper = await mountSuspended(Cover, { props: { src: 'https://example.com/a.jpg' } });
    const image = wrapper.find('img');
    setComplete(image.element, false);

    await wrapper.setProps({ src: 'https://example.com/b.jpg' });
    expect(image.classes()).toContain('v-skeleton-bone');

    await image.trigger(event);
    expect(image.classes()).not.toContain('v-skeleton-bone');

    await wrapper.setProps({ src: 'https://example.com/c.jpg' });
    expect(image.classes()).toContain('v-skeleton-bone');
  });
});
