import type { AudioOutput } from '@/features/player/types/player.types';

const SYSTEM_DEVICE_IDS = ['', 'default', 'communications'];
const STORAGE_KEY = 'audio-output';

const selectedId = ref('');
const outputs = ref<AudioOutput[]>([]);
const needsPermission = ref(true);
const isAsking = ref(false);
const isSupported = ref(false);

function checkSupport(): boolean {
  return (
    typeof AudioContext !== 'undefined' &&
    'setSinkId' in AudioContext.prototype &&
    'setSinkId' in HTMLMediaElement.prototype &&
    Boolean(navigator.mediaDevices?.enumerateDevices)
  );
}

function readSavedId(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveSelectedId(deviceId: string): void {
  selectedId.value = deviceId;
  try {
    localStorage.setItem(STORAGE_KEY, deviceId);
  } catch {
    void 0;
  }
}

export function useAudioOutput() {
  const player = usePlayer();
  const { setOutputDevice } = useAudioVisualizer();
  const toast = useToast();
  const { t } = useNuxtApp().$i18n;

  const activeId = computed(() =>
    outputs.value.some(({ id }) => id === selectedId.value) ? selectedId.value : ''
  );

  async function apply(): Promise<void> {
    const deviceId = needsPermission.value ? selectedId.value : activeId.value;
    const elements = [player.audioElement1.value, player.audioElement2.value];
    await setOutputDevice(deviceId);
    await Promise.allSettled(elements.map((element) => element?.setSinkId?.(deviceId)));
  }

  async function refresh(): Promise<void> {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const audioOutputs = devices.filter(({ kind }) => kind === 'audiooutput');
    needsPermission.value = !audioOutputs.some(({ label }) => label);
    outputs.value = audioOutputs
      .filter(({ deviceId, label }) => label && !SYSTEM_DEVICE_IDS.includes(deviceId))
      .map(({ deviceId, label }) => ({ id: deviceId, name: label }));
  }

  async function update(): Promise<void> {
    await refresh().catch(() => {});
    await apply().catch(() => setOutputDevice('').catch(() => {}));
  }

  async function askForNames(): Promise<void> {
    isAsking.value = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
    } catch {
      toast.info(t('settings.audio.output.denied'));
    } finally {
      isAsking.value = false;
    }
    await update();
  }

  async function select(deviceId: string): Promise<void> {
    const previousId = selectedId.value;
    saveSelectedId(deviceId);
    try {
      await apply();
    } catch {
      saveSelectedId(previousId);
      toast.danger(t('settings.audio.output.failed'));
      await update();
    }
  }

  function start(): void {
    isSupported.value = checkSupport();
    if (!isSupported.value) return;
    selectedId.value = readSavedId();
    navigator.mediaDevices.addEventListener('devicechange', () => void update());
    watch(player.audioElement1, () => void update(), { immediate: true });
  }

  return { outputs, activeId, needsPermission, isAsking, isSupported, askForNames, select, start };
}
