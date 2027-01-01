import type { TrackFeatures } from '../types/dj.types';
import type { SharedTrackFeatures } from '#shared/types/djFeatures.types';

const MAX_KNOWN = 5000;
const MAX_LOOKUP = 1000;

export const useDjLibraryStore = defineStore(
  'dj-library',
  () => {
    const knownFeatures = ref<Record<string, TrackFeatures>>({});
    const sharedFeatures = shallowRef<Record<string, TrackFeatures>>({});
    const sourceId = ref('queue');
    const requestedIds = new Set<string>();

    function rememberFeatures(
      videoId: string,
      { bpm, firstBeat, key, energy, drop }: TrackFeatures
    ): void {
      const entries = Object.entries(knownFeatures.value).filter(([id]) => id !== videoId);
      entries.push([videoId, { bpm, firstBeat, key, energy, drop }]);
      knownFeatures.value = Object.fromEntries(entries.slice(-MAX_KNOWN));
    }

    function isOffline(): boolean {
      return useAuthStore().currentUser?.isDemo === true;
    }

    async function lookUp(videoIds: string[]): Promise<void> {
      if (isOffline()) return;
      const missing = videoIds.filter((videoId) => !requestedIds.has(videoId));
      for (let index = 0; index < missing.length; index += MAX_LOOKUP) {
        const part = missing.slice(index, index + MAX_LOOKUP);
        for (const videoId of part) requestedIds.add(videoId);
        try {
          const found = await $fetch<SharedTrackFeatures[]>(useApiUrl('/api/dj/lookup'), {
            method: 'POST',
            body: { videoIds: part }
          });
          const entries = found.map(({ videoId, ...features }) => [videoId, features] as const);
          sharedFeatures.value = { ...sharedFeatures.value, ...Object.fromEntries(entries) };
        } catch {
          for (const videoId of part) requestedIds.delete(videoId);
          return;
        }
      }
    }

    async function share(videoId: string, features: Required<TrackFeatures>): Promise<void> {
      if (isOffline() || sharedFeatures.value[videoId]) return;
      try {
        await $fetch(useApiUrl('/api/dj/features'), {
          method: 'POST',
          body: { videoId, ...features }
        });
        sharedFeatures.value = { ...sharedFeatures.value, [videoId]: features };
      } catch (error) {
        console.warn('[DJ] Sharing the track data failed', { trackId: videoId, error });
      }
    }

    return { knownFeatures, sharedFeatures, sourceId, rememberFeatures, lookUp, share };
  },
  {
    persist: [
      {
        key: 'dj',
        storage: import.meta.client ? piniaPluginPersistedstate.localStorage() : undefined,
        pick: ['knownFeatures', 'sourceId']
      }
    ]
  }
);
