<script setup lang="ts">
interface Props {
  hasTitle?: boolean;
}

withDefaults(defineProps<Props>(), { hasTitle: false });

const friendsStore = useFriendsStore();
const { watchFriends } = useFriends();

watchFriends();
</script>

<template>
  <section class="friends-panel" :aria-label="$t('friends.title')">
    <h2 v-if="hasTitle" class="friends-panel__title">{{ $t('friends.title') }}</h2>

    <div v-if="!friendsStore.isLoaded" class="friends-panel__list">
      <div v-for="item in 4" :key="item" class="friends-panel__item">
        <AppSkeleton width="100%" height="104px" border-radius="var(--radius-md)" />
      </div>
    </div>

    <p
      v-else-if="friendsStore.hasFailed && friendsStore.friends.length === 0"
      class="friends-panel__note">
      {{ $t('friends.loadFailed') }}
    </p>

    <div v-else-if="friendsStore.friends.length === 0" class="friends-panel__empty">
      <AppIcon name="ph:users-duotone" class="friends-panel__empty-icon" />
      <p>{{ $t('friends.empty') }}</p>
      <NuxtLink to="/search" class="friends-panel__find">{{ $t('friends.findPeople') }}</NuxtLink>
    </div>

    <ul v-else class="friends-panel__list">
      <li v-for="friend in friendsStore.friends" :key="friend.sub" class="friends-panel__item">
        <AppPersonRow :sub="friend.sub" :name="friend.name" :picture="friend.picture">
          <template #badge><AppRankBadge :rank="friend.rank" is-overlay /></template>
        </AppPersonRow>
        <FriendActivityCard :friend="friend" />
      </li>
    </ul>
  </section>
</template>

<style scoped lang="scss">
.friends-panel {
  box-sizing: border-box;
  height: 100%;
  overflow-y: auto;
  padding: var(--friends-panel-padding, var(--space-2) var(--space-4) var(--space-6));

  &__title {
    margin: 0 0 var(--space-2);
    font-size: 1.0625rem;
  }

  &__list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
    gap: var(--space-5) var(--space-6);
  }

  &__item {
    min-width: 0;
  }

  &__note {
    color: var(--color-text-secondary);
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-10) var(--space-2);
    color: var(--color-text-secondary);
    text-align: center;
  }

  &__empty-icon {
    font-size: 3rem;
    opacity: 0.5;
  }

  &__find {
    padding: var(--space-3) var(--space-5);
    border-radius: var(--radius-control);
    background: var(--color-primary);
    color: var(--color-primary-foreground);
    font-weight: var(--font-weight-semibold);
    text-decoration: none;
  }
}
</style>
