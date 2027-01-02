<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import { formatActivityTime } from '../utils/activityTime';

import type { Friend } from '#shared/types/friends.types';

interface Props {
  friend: Friend;
}

const props = defineProps<Props>();

const { t, locale } = useI18n({ useScope: 'global' });
const friendsStore = useFriendsStore();
const roomStore = useRoomStore();
const { play, listenTogether } = useFriends();

const status = computed(() => {
  const { activity } = props.friend;
  if (!activity) return t('friends.nothing');
  return activity.isPlaying
    ? t('friends.nowPlaying')
    : t('friends.lastPlayed', { time: formatActivityTime(activity.updatedAt, locale.value) });
});
const isSameRoom = computed(
  () => props.friend.room !== null && props.friend.room.code === roomStore.room?.code
);
const isBusy = computed(() => friendsStore.busySub === props.friend.sub);
</script>

<template>
  <div class="friend-activity">
    <p
      class="friend-activity__status"
      :class="{ 'friend-activity__status--live': friend.activity?.isPlaying }">
      <span v-if="friend.activity?.isPlaying" class="friend-activity__pulse" />
      {{ status }}
    </p>

    <div v-if="friend.activity" class="friend-activity__track" @click="play(friend)">
      <button
        type="button"
        class="friend-activity__cover"
        :aria-label="$t('friends.play', { title: friend.activity.track.title })"
        @click.stop="play(friend)">
        <img
          :src="
            resizeImageUrl(friend.activity.track.thumbnailUrl, IMAGE_SIZE.thumb) ||
            `https://i.ytimg.com/vi/${friend.activity.track.videoId}/hqdefault.jpg`
          "
          alt=""
          loading="lazy" />
        <AppIcon name="ph:play-fill" class="friend-activity__play" />
      </button>
      <span class="friend-activity__text">
        <AppSongLink :track="friend.activity.track" class="friend-activity__title" />
        <AppTrackArtists :track="friend.activity.track" class="friend-activity__artist" />
      </span>
    </div>

    <p v-if="isSameRoom" class="friend-activity__status">{{ $t('friends.inRoom') }}</p>
    <AppButton
      v-else
      class="friend-activity__together"
      variant="secondary"
      size="sm"
      :loading="isBusy"
      :disabled="friend.room?.isFull"
      @click="listenTogether(friend)">
      <AppIcon name="ph:users-three" />
      {{
        $t(
          friend.room?.isFull
            ? 'friends.roomFull'
            : friend.room
              ? 'friends.join'
              : 'friends.listenTogether'
        )
      }}
    </AppButton>
  </div>
</template>

<style scoped lang="scss">
.friend-activity {
  --btn-radius: var(--radius-control);

  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  min-width: 0;

  &__status {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--color-text-secondary);
    font-size: var(--text-xs);

    &--live {
      color: var(--color-primary);
      font-weight: var(--font-weight-medium);
    }
  }

  &__pulse {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: currentcolor;
    animation: friend-activity-pulse 1.6s ease-in-out infinite;

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }

  &__track {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    padding: var(--space-2);
    border: 0;
    border-radius: var(--radius-md);
    background: var(--card-surface, var(--color-surface));
    color: var(--color-text-primary);
    font: inherit;
    text-align: left;
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover);

      .friend-activity__play {
        opacity: 1;
      }
    }
  }

  &__cover {
    position: relative;
    display: block;
    flex-shrink: 0;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    color: inherit;
    cursor: pointer;
    overflow: hidden;
    border-radius: var(--radius-sm);
    background: var(--color-surface-hover);

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__play {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    padding: 13px;
    background: rgb(0 0 0 / 0.5);
    color: #ffffff;
    opacity: 0;
    transition: opacity var(--transition-fast);
  }

  &__text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  &__title,
  &__artist {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__title {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
  }

  &__artist {
    color: var(--color-text-secondary);
    font-size: var(--text-xs);
  }
}

@keyframes friend-activity-pulse {
  50% {
    opacity: 0.35;
  }
}
</style>
