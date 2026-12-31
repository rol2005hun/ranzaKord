import type { Friend, FriendInvite } from '#shared/types/friends.types';
import type { RoomSettings } from '#shared/types/room.types';

const REFRESH_MS = 20_000;
const QUICK_ROOM: RoomSettings = { mode: 'everyone', maxMembers: 10 };

let viewers = 0;
let refreshTimer: ReturnType<typeof setInterval> | null = null;

export function useFriends() {
  const friendsStore = useFriendsStore();
  const authStore = useAuthStore();
  const roomStore = useRoomStore();
  const player = usePlayer();
  const { openRoom, joinRoom, getErrorText } = useRoom();
  const toast = useToast();
  const { t } = useNuxtApp().$i18n;

  async function load(): Promise<void> {
    const sub = authStore.currentUser?.sub;
    if (!sub || authStore.currentUser?.isDemo || document.hidden) return;
    try {
      const friends = await $fetch<Friend[]>(useApiUrl('/api/friends'), {
        headers: getAuthHeaders()
      });
      if (authStore.currentUser?.sub !== sub) return;
      friendsStore.friends = friends;
      friendsStore.hasFailed = false;
    } catch {
      friendsStore.hasFailed = true;
    } finally {
      friendsStore.isLoaded = true;
    }
  }

  function watchFriends(): void {
    onMounted(() => {
      viewers++;
      void load();
      refreshTimer ??= setInterval(() => void load(), REFRESH_MS);
    });
    onBeforeUnmount(() => {
      viewers--;
      if (viewers > 0 || !refreshTimer) return;
      clearInterval(refreshTimer);
      refreshTimer = null;
    });
  }

  function play({ activity }: Friend): void {
    if (activity) player.playQueue([{ ...activity.track }], 0);
  }

  async function invite(friend: Friend): Promise<void> {
    if (!roomStore.isInRoom) await openRoom(QUICK_ROOM);
    await $fetch(useApiUrl('/api/friends/invite'), {
      method: 'POST',
      headers: getAuthHeaders(),
      body: { sub: friend.sub }
    });
    toast.success(t('friends.invited', { name: friend.name }));
  }

  async function listenTogether(friend: Friend): Promise<void> {
    if (friendsStore.busySub) return;
    friendsStore.busySub = friend.sub;
    try {
      if (friend.room && friend.room.code !== roomStore.room?.code)
        await joinRoom(friend.room.code);
      else await invite(friend);
    } catch (error) {
      toast.danger(friend.room ? getErrorText(error) : t('friends.errors.inviteFailed'));
    } finally {
      friendsStore.busySub = '';
    }
  }

  async function acceptInvite({ id, code }: FriendInvite): Promise<void> {
    friendsStore.dismissInvite(id);
    try {
      await joinRoom(code);
    } catch (error) {
      toast.danger(getErrorText(error));
    }
  }

  return { load, watchFriends, play, listenTogether, acceptInvite };
}
