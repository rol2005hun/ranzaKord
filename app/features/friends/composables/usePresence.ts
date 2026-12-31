import type { PresenceReport, PresenceResponse } from '#shared/types/friends.types';

const REPORT_MS = 20_000;
const SETTLE_MS = 1000;

export function usePresence(): void {
  const authStore = useAuthStore();
  const playerStore = usePlayerStore();
  const friendsStore = useFriendsStore();
  const { isOffline } = useNetworkStatus();

  function getReport(): PresenceReport {
    const track = playerStore.currentTrack;
    if (!track || authStore.currentUser?.shareActivity === false) {
      return { track: null, isPlaying: false };
    }
    const { videoId, title, artist, thumbnailUrl, durationSeconds } = track;
    return {
      track: { videoId, title, artist, thumbnailUrl, durationSeconds },
      isPlaying: playerStore.isPlaying
    };
  }

  async function report(): Promise<void> {
    const user = authStore.currentUser;
    if (!user || user.isDemo || isOffline.value) return;
    try {
      const { invites } = await $fetch<PresenceResponse>(useApiUrl('/api/me/presence'), {
        method: 'POST',
        headers: getAuthHeaders(),
        body: getReport()
      });
      friendsStore.receiveInvites(invites);
    } catch {
      void 0;
    }
  }

  onMounted(() => {
    void report();
    useIntervalFn(() => {
      if (!document.hidden || playerStore.isPlaying) void report();
    }, REPORT_MS);
    watchDebounced(
      () => [
        playerStore.currentTrack?.videoId,
        playerStore.isPlaying,
        authStore.currentUser?.sub,
        authStore.currentUser?.shareActivity
      ],
      () => void report(),
      { debounce: SETTLE_MS }
    );
    useEventListener(document, 'visibilitychange', () => {
      if (!document.hidden) void report();
    });
  });

  watch(
    () => authStore.currentUser?.sub,
    () => friendsStore.clear()
  );
}
