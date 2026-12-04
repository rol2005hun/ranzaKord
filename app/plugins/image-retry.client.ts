import { retryImageOnError } from '@/utils/imageRetry';

export default defineNuxtPlugin(() => {
  if (!import.meta.client) return;

  const onCaptureError = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLImageElement)) return;
    if (target.dataset.managedRetry === 'true') return;
    retryImageOnError(event);
  };

  window.addEventListener('error', onCaptureError, true);
});
