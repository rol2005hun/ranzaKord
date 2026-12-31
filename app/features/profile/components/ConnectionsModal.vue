<script setup lang="ts">
import { useI18n } from 'vue-i18n';

import { getAuthHeaders } from '@/utils/auth';

import type { UserConnection, UserConnectionsResponse } from '../types/profile.types';

interface Props {
  modelValue: boolean;
  userId: string;
  type: 'followers' | 'following';
}

const props = defineProps<Props>();
const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  followChanged: [isFollowed: boolean];
}>();

const { t } = useI18n({ useScope: 'global' });
const authStore = useAuthStore();
const toast = useToast();

const data = ref<UserConnectionsResponse | null>(null);
const pending = ref(false);
const error = ref<Error | null>(null);
const busySub = ref('');

watch(
  () => props.modelValue,
  async (isOpen) => {
    if (isOpen) {
      data.value = null;
      error.value = null;
      pending.value = true;

      try {
        const response = await $fetch<UserConnectionsResponse>(
          useApiUrl(
            `/api/user/connections?id=${encodeURIComponent(props.userId)}&type=${props.type}`
          ),
          {
            headers: getAuthHeaders()
          }
        );
        data.value = response;
      } catch (err) {
        error.value = err as Error;
      } finally {
        pending.value = false;
      }
    }
  }
);

const modalTitle = computed(() => {
  return props.type === 'followers'
    ? t('profile.connectionsModalTitle.followers')
    : t('profile.connectionsModalTitle.following');
});

function close(): void {
  emit('update:modelValue', false);
}

async function toggleFollow(user: UserConnection): Promise<void> {
  if (busySub.value) return;
  busySub.value = user.sub;
  try {
    await $fetch(useApiUrl('/api/user/follow'), {
      method: 'POST',
      headers: getAuthHeaders(),
      body: { action: user.isFollowed ? 'unfollow' : 'follow', targetSub: user.sub }
    });
    user.isFollowed = !user.isFollowed;
    emit('followChanged', user.isFollowed);
  } catch {
    toast.danger(t('profile.followError'));
  } finally {
    busySub.value = '';
  }
}
</script>

<template>
  <AppModal :model-value="modelValue" :title="modalTitle" @update:model-value="close">
    <div class="connections-modal">
      <AppSpinner v-if="pending && !data" size="md" class="connections-modal__spinner" />
      <p v-else-if="error" class="connections-modal__note">{{ t('core.errors.unknown') }}</p>
      <template v-else-if="data">
        <p
          v-if="data.users.length === 0 && data.anonymousCount === 0"
          class="connections-modal__note">
          {{ t('profile.noConnections') }}
        </p>
        <AppPersonRow
          v-for="user in data.users"
          :key="user.sub"
          :sub="user.sub"
          :name="user.name"
          :picture="user.picture"
          @open="close">
          <template #badge><AppRankBadge :rank="user.rank" is-overlay /></template>
          <AppButton
            v-if="user.sub !== authStore.currentUser?.sub"
            class="connections-modal__follow"
            :variant="user.isFollowed ? 'ghost' : 'secondary'"
            :loading="busySub === user.sub"
            :aria-pressed="Boolean(user.isFollowed)"
            :aria-label="`${t('profile.follow')}: ${user.name}`"
            @click="toggleFollow(user)">
            {{ t(user.isFollowed ? 'profile.following' : 'profile.follow') }}
          </AppButton>
        </AppPersonRow>
        <p v-if="data.anonymousCount > 0" class="connections-modal__note">
          {{
            t(data.users.length > 0 ? 'profile.anonymousCount' : 'profile.anonymousCountOnly', {
              count: data.anonymousCount
            })
          }}
        </p>
      </template>
    </div>
  </AppModal>
</template>

<style scoped lang="scss">
.connections-modal {
  &__spinner {
    display: block;
    margin: var(--space-6) auto;
  }

  &__note {
    margin: var(--space-3) 0 0;
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }
}
</style>
