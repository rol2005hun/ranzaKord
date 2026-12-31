<script setup lang="ts">
const friendsStore = useFriendsStore();
const { acceptInvite } = useFriends();
</script>

<template>
  <Teleport to="body">
    <Transition name="friend-invite">
      <div
        v-if="friendsStore.invite"
        class="friend-invite"
        role="alertdialog"
        :aria-label="$t('rooms.title')">
        <span class="friend-invite__avatar">
          <img
            v-if="friendsStore.invite.from.picture"
            :src="friendsStore.invite.from.picture"
            alt="" />
          <AppIcon v-else name="ph:user-fill" />
        </span>
        <p class="friend-invite__text">
          {{ $t('friends.inviteTitle', { name: friendsStore.invite.from.name }) }}
        </p>
        <div class="friend-invite__actions">
          <AppButton
            size="sm"
            variant="ghost"
            @click="friendsStore.dismissInvite(friendsStore.invite.id)">
            {{ $t('friends.decline') }}
          </AppButton>
          <AppButton size="sm" @click="acceptInvite(friendsStore.invite)">
            {{ $t('friends.accept') }}
          </AppButton>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped lang="scss">
.friend-invite {
  --btn-radius: var(--radius-control);

  position: fixed;
  top: calc(var(--titlebar-height) + var(--safe-area-top) + var(--space-4));
  left: 50%;
  z-index: var(--z-toast);
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: var(--space-3) var(--space-4);
  box-sizing: border-box;
  width: min(380px, calc(100vw - 2rem));
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  background: var(--color-surface);
  box-shadow: var(--shadow-xl);
  transform: translateX(-50%);

  &__avatar {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    overflow: hidden;
    border-radius: 50%;
    background: var(--color-surface-hover);
    font-size: 1.5rem;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__text {
    font-weight: var(--font-weight-medium);
  }

  &__actions {
    display: flex;
    grid-column: 1 / -1;
    justify-content: flex-end;
    gap: var(--space-2);
  }
}

.friend-invite-enter-active,
.friend-invite-leave-active {
  transition:
    opacity var(--transition-base),
    transform var(--transition-base);
}

.friend-invite-enter-from,
.friend-invite-leave-to {
  opacity: 0;
  transform: translate(-50%, -16px);
}

@media (prefers-reduced-motion: reduce) {
  .friend-invite-enter-active,
  .friend-invite-leave-active {
    transition: none;
  }
}
</style>
