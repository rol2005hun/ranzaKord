import type { DirectiveBinding } from 'vue';

const ATOMIC_TAGS = new Set(['IMG', 'SVG', 'VIDEO', 'CANVAS', 'INPUT', 'SELECT', 'TEXTAREA']);
const IGNORED_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
const trackedBones = new WeakMap<HTMLElement, Set<HTMLElement>>();
const settledSources = new WeakMap<HTMLImageElement, string>();

function hasDirectText(el: Element): boolean {
  for (let i = 0; i < el.childNodes.length; i++) {
    const node = el.childNodes[i];
    if (node && node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
      return true;
    }
  }
  return false;
}

function clearSkeleton(root: HTMLElement): void {
  root.classList.remove('v-skeleton-active');
  root.removeAttribute('aria-busy');
  const bones = trackedBones.get(root);
  if (!bones) return;
  bones.forEach((node) => {
    node.classList.remove('v-skeleton-bone');
  });
  bones.clear();
  trackedBones.delete(root);
}

function collectBones(node: Element, result: Set<HTMLElement>): void {
  if (!(node instanceof HTMLElement || node instanceof SVGElement)) return;
  if (IGNORED_TAGS.has(node.tagName)) return;
  if (node.hasAttribute('data-skeleton-ignore')) return;

  if (node.hasAttribute('data-skeleton')) {
    result.add(node as unknown as HTMLElement);
    return;
  }

  if (ATOMIC_TAGS.has(node.tagName)) {
    result.add(node as unknown as HTMLElement);
    return;
  }

  if (node.tagName === 'BUTTON' && node.children.length === 0) {
    result.add(node as unknown as HTMLElement);
    return;
  }

  const children = Array.from(node.children);
  if (children.length === 0) {
    if (hasDirectText(node)) {
      result.add(node as unknown as HTMLElement);
    }
    return;
  }

  if (hasDirectText(node) && children.every((child) => child.tagName === 'SVG')) {
    result.add(node as unknown as HTMLElement);
    return;
  }

  for (const child of children) {
    collectBones(child, result);
  }
}

function applySkeleton(root: HTMLElement, active: boolean): void {
  clearSkeleton(root);
  if (!active) return;

  root.classList.add('v-skeleton-active');
  root.setAttribute('aria-busy', 'true');

  const bones = new Set<HTMLElement>();
  if (root.hasAttribute('data-skeleton') || ATOMIC_TAGS.has(root.tagName)) {
    bones.add(root);
  } else {
    collectBones(root, bones);
  }

  bones.forEach((node) => {
    node.classList.add('v-skeleton-bone');
  });
  trackedBones.set(root, bones);
}

function syncImage(image: HTMLImageElement): void {
  const source = image.getAttribute('src') ?? '';
  const isSettled = !source || image.complete || settledSources.get(image) === source;
  image.classList.toggle('v-skeleton-bone', !isSettled);
}

function settleImage(event: Event): void {
  const image = event.currentTarget as HTMLImageElement;
  settledSources.set(image, image.getAttribute('src') ?? '');
  syncImage(image);
}

function isAutomaticImage(
  el: HTMLElement,
  binding: DirectiveBinding<boolean | undefined>
): el is HTMLImageElement {
  return el instanceof HTMLImageElement && binding.value === undefined;
}

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive<HTMLElement, boolean | undefined>('skeleton', {
    getSSRProps(binding: DirectiveBinding<boolean | undefined>) {
      return binding.value
        ? {
            class: 'v-skeleton-active',
            'aria-busy': 'true'
          }
        : {};
    },
    mounted(el: HTMLElement, binding: DirectiveBinding<boolean | undefined>) {
      if (isAutomaticImage(el, binding)) {
        el.addEventListener('load', settleImage);
        el.addEventListener('error', settleImage);
        syncImage(el);
        return;
      }
      applySkeleton(el, Boolean(binding.value));
    },
    updated(el: HTMLElement, binding: DirectiveBinding<boolean | undefined>) {
      if (isAutomaticImage(el, binding)) {
        syncImage(el);
        return;
      }
      applySkeleton(el, Boolean(binding.value));
    },
    unmounted(el: HTMLElement) {
      el.removeEventListener('load', settleImage);
      el.removeEventListener('error', settleImage);
      clearSkeleton(el);
    }
  });
});
