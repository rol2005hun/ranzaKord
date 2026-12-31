<script setup lang="ts">
import { getAuthHeaders } from '@/utils/auth';

import type { ConnectionType, UserConnectionsResponse } from '../types/profile.types';

interface Props {
  userId: string;
  type: ConnectionType;
  count: number;
}

const VISIBLE_PEOPLE = 8;

const props = defineProps<Props>();

const emit = defineEmits<{
  showAll: [];
}>();

const { primeTitlebarMeta } = useTitlebarMeta();

const response = ref<UserConnectionsResponse | null>(null);
const people = computed(() => response.value?.users.slice(0, VISIBLE_PEOPLE) ?? []);
const hasMore = computed(() => props.count > people.value.length);

async function load(): Promise<void> {
  if (!props.count) {
    response.value = null;
    return;
  }
  try {
    response.value = await $fetch<UserConnectionsResponse>(
      useApiUrl(`/api/user/connections?id=${encodeURIComponent(props.userId)}&type=${props.type}`),
      { headers: getAuthHeaders() }
    );
  } catch {
    response.value = null;
  }
}

watch(() => [props.userId, props.type, props.count], load, { immediate: true });
</script>

<template>
  <section v-if="people.length > 0" class="profile-connections">
    <div class="profile-connections__header">
      <h2 class="profile-connections__title">
        {{ $t(type === 'following' ? 'profile.peopleYouFollow' : 'profile.followers') }}
      </h2>
      <button
        v-if="hasMore"
        type="button"
        class="profile-connections__all"
        @click="emit('showAll')">
        {{ $t('profile.showAll') }}
      </button>
    </div>
    <div class="profile-connections__list">
      <NuxtLink
        v-for="person in people"
        :key="person.sub"
        :to="`/user/${person.sub}`"
        class="profile-connections__person"
        @click="
          primeTitlebarMeta(`/user/${person.sub}`, {
            title: person.name,
            image: person.picture || undefined,
            icon: 'ph:user-circle',
            rounded: true
          })
        ">
        <span class="profile-connections__portrait">
          <span class="profile-connections__avatar">
            <img v-if="person.picture" :src="person.picture" alt="" loading="lazy" />
            <AppIcon v-else name="ph:user-fill" />
          </span>
          <AppRankBadge :rank="person.rank" is-overlay class="profile-connections__rank" />
        </span>
        <span class="profile-connections__name">{{ person.name }}</span>
      </NuxtLink>
    </div>
  </section>
</template>

<style scoped lang="scss">
.profile-connections {
  margin-top: var(--space-8);

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    min-height: 44px;
    margin-bottom: var(--space-2);
  }

  &__title {
    font-size: var(--text-section);
  }

  &__all {
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--color-text-secondary);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    cursor: pointer;

    &:hover {
      color: var(--color-text-primary);
    }
  }

  &__list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
    gap: var(--space-5) var(--card-gap);
  }

  &__person {
    min-width: 0;
    color: var(--color-text-primary);
    font-weight: var(--font-weight-medium);
    text-align: center;
    text-decoration: none;

    &:hover .profile-connections__name {
      text-decoration: underline;
    }
  }

  &__portrait {
    position: relative;
    display: block;
    max-width: 128px;
    margin: 0 auto var(--space-3);

    .profile-connections__rank {
      right: 3%;
      bottom: 3%;
      width: 1.625rem;
      height: 1.625rem;
      font-size: 1.0625rem;
    }
  }

  &__avatar {
    display: grid;
    place-items: center;
    width: 100%;
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: 50%;
    background: var(--color-surface-raised);
    color: var(--color-text-secondary);
    font-size: 2.5rem;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__name {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

@container page (max-width: 560px) {
  .profile-connections {
    &__list {
      display: flex;
      margin: 0 calc(var(--page-gutter) * -1);
      padding: 0 var(--page-gutter);
      overflow-x: auto;
      scrollbar-width: none;
    }

    &__person {
      flex: 0 0 84px;
      font-size: var(--text-sm);
    }
  }
}
</style>
