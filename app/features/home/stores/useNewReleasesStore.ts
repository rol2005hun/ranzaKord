import type { NewRelease, NewReleasesResponse } from '../types/home.types';

const RELOAD_AFTER_MS = 3 * 60 * 60 * 1000;
const MAX_SEEN_IDS = 300;
const RETRY_AFTER_MS = 30_000;
const MAX_RETRIES = 4;

export const useNewReleasesStore = defineStore('new-releases', () => {
  const authStore = useAuthStore();
  const releases = ref<NewRelease[]>([]);
  const seenIds = ref<string[]>([]);
  const loadedAt = ref(0);
  const loadedSub = ref('');

  const unseenIds = computed(() => {
    const seen = new Set(seenIds.value);
    return releases.value.filter(({ id }) => !seen.has(id)).map(({ id }) => id);
  });
  const hasUnseen = computed(() => unseenIds.value.length > 0);

  function getSeenKey(): string {
    return `new-releases-seen:${loadedSub.value}`;
  }

  function readSeen(): string[] {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(getSeenKey()) ?? '[]');
      return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [];
    } catch {
      return [];
    }
  }

  async function request(sub: string, retries: number): Promise<void> {
    try {
      const response = await $fetch<NewReleasesResponse>(useApiUrl('/api/home/new-releases'), {
        headers: getAuthHeaders()
      });
      if (loadedSub.value !== sub) return;
      releases.value = response.releases;
      if (!response.isComplete && retries > 0) {
        setTimeout(() => void request(sub, retries - 1), RETRY_AFTER_MS);
      }
    } catch {
      loadedAt.value = 0;
    }
  }

  async function load(): Promise<void> {
    const user = authStore.currentUser;
    if (!user || user.isDemo) return;
    if (loadedSub.value === user.sub && Date.now() - loadedAt.value < RELOAD_AFTER_MS) return;
    if (loadedSub.value !== user.sub) releases.value = [];
    loadedSub.value = user.sub;
    loadedAt.value = Date.now();
    seenIds.value = readSeen();
    await request(user.sub, MAX_RETRIES);
  }

  function markSeen(): void {
    if (!hasUnseen.value) return;
    seenIds.value = [...unseenIds.value, ...seenIds.value].slice(0, MAX_SEEN_IDS);
    try {
      localStorage.setItem(getSeenKey(), JSON.stringify(seenIds.value));
    } catch {
      void 0;
    }
  }

  return { releases, unseenIds, hasUnseen, load, markSeen };
});
