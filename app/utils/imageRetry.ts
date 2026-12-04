const MAX_IMAGE_RETRIES = 3;
const BASE_RETRY_DELAY_MS = 1200;

export function retryImageOnError(event: Event, onExhausted?: () => void): void {
  const target = event.target;
  if (!(target instanceof HTMLImageElement)) return;

  const originalSrc = target.dataset.originalSrc || target.currentSrc || target.getAttribute('src');
  if (
    !originalSrc ||
    !/^https?:\/\//i.test(originalSrc) ||
    !/(googleusercontent\.com|ytimg\.com|ggpht\.com)/i.test(originalSrc)
  ) {
    onExhausted?.();
    return;
  }

  target.dataset.originalSrc = originalSrc;

  const currentRetries = Number.parseInt(target.dataset.retryCount || '0', 10);
  if (currentRetries >= MAX_IMAGE_RETRIES) {
    onExhausted?.();
    return;
  }

  const nextRetry = currentRetries + 1;
  target.dataset.retryCount = String(nextRetry);

  const delay = BASE_RETRY_DELAY_MS * Math.pow(2, currentRetries) + Math.floor(Math.random() * 600);

  window.setTimeout(() => {
    if (!target.isConnected) return;
    target.referrerPolicy = 'no-referrer';
    target.removeAttribute('src');
    window.requestAnimationFrame(() => {
      if (target.isConnected) {
        target.setAttribute('src', originalSrc);
      }
    });
  }, delay);
}
