<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { RoomMember, RoomQueueItem } from '#shared/types/room.types';

interface Props {
  hasTitle?: boolean;
}

withDefaults(defineProps<Props>(), { hasTitle: false });

const roomStore = useRoomStore();
const authStore = useAuthStore();
const { updateSettings, removeTrack, getInviteLink } = useRoom();
const { t } = useI18n();
const { copy, copied } = useClipboard({ legacy: true });

const room = computed(() => roomStore.room);
const membersBySub = computed(
  () => new Map(room.value?.members.map((member) => [member.sub, member]))
);

function getDetail(member: RoomMember): string {
  if (!member.isConnected) return t('rooms.reconnecting');
  return member.sub === room.value?.hostSub ? t('rooms.host') : t('rooms.synced');
}

function getName({ sub, name }: RoomMember): string {
  return sub === authStore.currentUser?.sub ? `${name} (${t('rooms.you')})` : name;
}

function canRemove(item: RoomQueueItem): boolean {
  return roomStore.canControl || item.addedBy === authStore.currentUser?.sub;
}
</script>

<template>
  <section class="room-panel" :aria-label="$t('rooms.title')">
    <h2 v-if="hasTitle" class="room-panel__title">{{ $t('rooms.title') }}</h2>

    <div v-if="!room" class="room-panel__empty">
      <AppIcon name="ph:users-three-duotone" class="room-panel__empty-icon" />
      <p>{{ $t('rooms.intro') }}</p>
      <AppButton @click="roomStore.isStartOpen = true">{{ $t('rooms.open') }}</AppButton>
    </div>

    <template v-else>
      <div class="room-panel__invite">
        <span class="room-panel__code" :aria-label="$t('rooms.code')">{{ room.code }}</span>
        <button type="button" class="room-panel__action" @click="copy(getInviteLink())">
          {{ $t(copied ? 'rooms.copied' : 'rooms.copyLink') }}
        </button>
      </div>

      <p v-if="roomStore.connection === 'reconnecting'" class="room-panel__alert" role="status">
        {{ $t('rooms.lostConnection') }}
      </p>

      <RoomReactionBar class="room-panel__reactions" />

      <div class="room-panel__heading">
        <h3>{{ $t('rooms.listening') }}</h3>
        <span>{{ room.members.length }} / {{ room.maxMembers }}</span>
      </div>
      <AppPersonRow
        v-for="member in room.members"
        :key="member.sub"
        :sub="member.sub"
        :name="getName(member)"
        :picture="member.picture"
        :detail="getDetail(member)"
        @open="roomStore.isSheetOpen = false" />

      <RoomSettingsFields
        v-if="roomStore.isHost"
        class="room-panel__settings"
        :mode="room.mode"
        :max-members="room.maxMembers"
        :min-members="Math.max(2, room.members.length)"
        @change="updateSettings" />

      <div class="room-panel__heading">
        <h3>{{ $t('rooms.queue') }}</h3>
      </div>
      <p v-if="room.queue.length === 0" class="room-panel__note">{{ $t('rooms.queueEmpty') }}</p>
      <ul v-else class="room-panel__queue">
        <li v-for="item in room.queue" :key="item.itemId" class="room-panel__item">
          <img
            :src="
              resizeImageUrl(item.thumbnailUrl, IMAGE_SIZE.thumb) ||
              `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`
            "
            alt=""
            loading="lazy"
            class="room-panel__cover" />
          <span class="room-panel__track">
            <AppSongLink :track="item" class="room-panel__track-title" />
            <AppTrackArtists :track="item" class="room-panel__track-artist" />
          </span>
          <span
            v-if="membersBySub.get(item.addedBy)"
            class="room-panel__adder"
            :title="$t('rooms.addedBy', { name: membersBySub.get(item.addedBy)?.name ?? '' })">
            <RoomAvatars :members="[membersBySub.get(item.addedBy)!]" :size="22" />
          </span>
          <button
            v-if="canRemove(item)"
            type="button"
            class="room-panel__remove"
            :aria-label="$t('rooms.removeTrack', { title: item.title })"
            @click="removeTrack(item.itemId)">
            <AppIcon name="ph:x" />
          </button>
        </li>
      </ul>

      <button
        type="button"
        class="room-panel__action room-panel__action--wide"
        @click="roomStore.isLeaveOpen = true">
        {{ $t('rooms.leave') }}
      </button>
    </template>
  </section>
</template>

<style scoped lang="scss">
.room-panel {
  box-sizing: border-box;
  height: 100%;
  overflow-y: auto;
  padding: var(--room-panel-padding, var(--space-2) var(--space-4) var(--space-6));

  &__title {
    margin: 0 0 var(--space-3);
    font-size: 1.0625rem;
  }

  &__reactions {
    margin-top: var(--space-3);
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-10) var(--space-2);
    color: var(--color-text-secondary);
    text-align: center;

    --btn-radius: var(--radius-control);
    --btn-padding-y-md: 0.75rem;

    p {
      margin: 0;
    }
  }

  &__empty-icon {
    font-size: 3rem;
    opacity: 0.5;
  }

  &__invite {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
    border-radius: var(--radius-lg);
    background: var(--room-panel-surface, var(--card-surface, var(--color-surface)));
  }

  &__code {
    font-size: 1.375rem;
    font-weight: var(--font-weight-semibold);
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.06em;
    user-select: all;
  }

  &__action {
    height: 44px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-control);
    background: var(--color-surface-raised);
    color: var(--color-text-primary);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    white-space: nowrap;
    cursor: pointer;

    &:hover {
      background: var(--color-border-hover);
    }

    &--wide {
      width: 100%;
      margin-top: var(--space-4);
    }
  }

  &__alert {
    margin: var(--space-3) 0 0;
    color: var(--color-warning);
    font-size: var(--text-sm);
  }

  &__heading {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin: var(--space-4) 0 var(--space-1);
    color: var(--color-text-secondary);
    font-size: 0.8125rem;
    font-variant-numeric: tabular-nums;

    h3 {
      margin: 0;
      font-size: inherit;
      font-weight: var(--font-weight-medium);
    }
  }

  &__settings {
    margin-top: var(--space-3);
    padding: var(--space-4) 0 var(--space-1);
    border-block: 1px solid var(--color-border);
  }

  &__note {
    margin: var(--space-2) 0;
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }

  &__queue {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: 6px 0;
  }

  &__cover {
    flex-shrink: 0;
    width: 38px;
    height: 38px;
    border-radius: var(--radius-sm);
    background: var(--color-surface-hover);
    object-fit: cover;
  }

  &__track {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  &__track-title,
  &__track-artist {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__track-title {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
  }

  &__track-artist {
    color: var(--color-text-secondary);
    font-size: var(--text-xs);
  }

  &__adder {
    display: flex;
  }

  &__remove {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 32px;
    height: 44px;
    margin-right: calc(var(--space-2) * -1);
    padding: 0;
    border: 0;
    border-radius: var(--radius-control);
    background: none;
    color: var(--color-text-secondary);
    cursor: pointer;

    &:hover {
      color: var(--color-text-primary);
    }
  }
}
</style>
