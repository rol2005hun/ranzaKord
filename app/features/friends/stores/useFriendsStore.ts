import type { Friend, FriendInvite } from '#shared/types/friends.types';

const MAX_HANDLED_INVITES = 50;

export const useFriendsStore = defineStore('friends', () => {
  const friends = ref<Friend[]>([]);
  const invites = ref<FriendInvite[]>([]);
  const isLoaded = ref(false);
  const hasFailed = ref(false);
  const busySub = ref('');
  const handledInvites = new Set<string>();

  const invite = computed(() => invites.value[0] ?? null);

  function getFriend(sub: string): Friend | null {
    return friends.value.find((friend) => friend.sub === sub) ?? null;
  }

  function receiveInvites(received: FriendInvite[]): void {
    invites.value = received.filter(({ id }) => !handledInvites.has(id));
  }

  function dismissInvite(id: string): void {
    if (handledInvites.size >= MAX_HANDLED_INVITES) handledInvites.clear();
    handledInvites.add(id);
    invites.value = invites.value.filter((item) => item.id !== id);
  }

  function clear(): void {
    friends.value = [];
    invites.value = [];
    isLoaded.value = false;
    hasFailed.value = false;
  }

  return {
    friends,
    invites,
    invite,
    isLoaded,
    hasFailed,
    busySub,
    getFriend,
    receiveInvites,
    dismissInvite,
    clear
  };
});
