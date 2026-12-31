<script setup lang="ts">
import { IMAGE_SIZE, resizeImageUrl } from '@/utils/image';

import type { RoomFetchError } from '@/features/rooms/types/rooms.types';
import type { RoomPreview } from '#shared/types/room.types';

interface Props {
  code: string;
}

const props = defineProps<Props>();

const layoutStore = useLayoutStore();
const { previewRoom, joinRoom, getErrorText } = useRoom();
const { t } = useI18n();

const roomInvite = useCookie<string | null>('room_invite');
const preview = ref<RoomPreview | null>(null);
const errorText = ref('');
const isJoining = ref(false);

const canJoin = computed(
  () =>
    preview.value !== null && !errorText.value && (preview.value.isMember || !preview.value.isFull)
);

const coverUrl = computed(() => {
  const track = preview.value?.track;
  if (!track) return '';
  return (
    resizeImageUrl(track.thumbnailUrl, IMAGE_SIZE.cover) ||
    `https://i.ytimg.com/vi/${track.videoId}/hqdefault.jpg`
  );
});

async function load(): Promise<void> {
  try {
    preview.value = await previewRoom(props.code);
    roomInvite.value = null;
  } catch (error) {
    if ((error as RoomFetchError).status !== 401) roomInvite.value = null;
    errorText.value = getErrorText(error);
  }
}

async function join(): Promise<void> {
  isJoining.value = true;
  try {
    await joinRoom(props.code);
    if (window.innerWidth > 768) layoutStore.openRightSidebar('room');
    await navigateTo('/');
  } catch (error) {
    errorText.value = getErrorText(error);
    isJoining.value = false;
  }
}

onMounted(load);

useHead({ title: () => t('rooms.title') });
</script>

<template>
  <div class="room-invite">
    <AppSpinner v-if="!preview && !errorText" size="lg" />
    <template v-else>
      <img v-if="coverUrl" :src="coverUrl" alt="" class="room-invite__cover" />
      <AppIcon v-else name="ph:users-three-duotone" class="room-invite__icon" />
      <h1 class="room-invite__title">
        {{ preview ? $t('rooms.roomOf', { name: preview.hostName }) : $t('rooms.title') }}
      </h1>
      <template v-if="preview">
        <p v-if="preview.track" class="room-invite__text">
          {{ $t('rooms.nowPlaying', { title: preview.track.title, artist: preview.track.artist }) }}
        </p>
        <p class="room-invite__people">
          {{ $t('rooms.insideNow', { names: preview.memberNames.join(', ') }) }}
        </p>
      </template>
      <p v-if="errorText || !canJoin" class="room-invite__text" role="alert">
        {{ errorText || $t('rooms.full') }}
      </p>
      <AppButton
        v-if="canJoin"
        class="room-invite__join"
        size="lg"
        :loading="isJoining"
        @click="join">
        {{ $t('rooms.join') }}
      </AppButton>
      <NuxtLink to="/" class="room-invite__back">
        {{ $t(preview && !errorText ? 'rooms.notNow' : 'rooms.backHome') }}
      </NuxtLink>
    </template>
  </div>
</template>

<style scoped lang="scss">
.room-invite {
  --btn-radius: var(--radius-control);

  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 0;
  padding: var(--space-8) var(--space-5);
  overflow-y: auto;
  text-align: center;

  &__cover {
    width: min(300px, 70vw, 40dvh);
    aspect-ratio: 1;
    border-radius: var(--radius-md);
    object-fit: cover;
  }

  &__icon {
    color: var(--color-text-secondary);
    font-size: 5rem;
  }

  &__title {
    margin: var(--space-8) 0 0;
    font-size: clamp(2rem, 4vw, 2.75rem);
    line-height: 1.1;
    text-wrap: balance;
  }

  &__text {
    margin: var(--space-3) 0 0;
    color: var(--color-text-secondary);
    font-size: 1.0625rem;
  }

  &__people {
    margin: var(--space-5) 0 0;
    font-weight: var(--font-weight-medium);
  }

  &__join {
    min-height: 54px;
    margin-top: var(--space-8);
  }

  &__back {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    margin-top: var(--space-2);
    padding: 0 var(--space-4);
    color: var(--color-text-secondary);
    font-weight: var(--font-weight-medium);
    text-decoration: none;

    &:hover {
      color: var(--color-text-primary);
    }
  }
}
</style>
