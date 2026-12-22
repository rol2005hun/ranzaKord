import type { UpdateInfo } from '@/features/updater/types/updater.types';

export const useUpdaterStore = defineStore('updater', () => {
  const info = ref<UpdateInfo>({
    available: false,
    version: '',
    name: '',
    body: '',
    date: '',
    isMandatory: false,
    downloading: false,
    readyToInstall: false,
    progress: 0,
    total: 0,
    error: null,
    externalDownloadUrl: null,
    downloadSize: null,
    assetCount: null
  });

  const showModal = ref(false);
  const showWebBanner = ref(false);
  const hasChecked = ref(false);

  function patch(data: Partial<UpdateInfo>) {
    info.value = { ...info.value, ...data };
  }

  function dismiss() {
    if (!info.value.isMandatory) {
      showModal.value = false;
    }
  }

  function dismissWebBanner() {
    showWebBanner.value = false;
  }

  return { info, showModal, showWebBanner, hasChecked, patch, dismiss, dismissWebBanner };
});
