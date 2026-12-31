import { getPlayerRemote } from '@/features/player/utils/playerRemote';

export default defineNuxtPlugin(() => {
  const authStore = useAuthStore();

  watch(
    () => authStore.isAuthenticated,
    (isSignedIn) => {
      if (!isSignedIn) getPlayerRemote()?.leave();
    }
  );
});
