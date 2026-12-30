<script setup lang="ts">
import type {
  PlaylistCollaborator,
  UserProfileMin,
  UserSearchResult
} from '@/features/playlists/types/playlists.types';

interface Props {
  modelValue: boolean;
  playlistId: string;
  playlistName?: string;
  owner?: UserProfileMin;
  collaborators: PlaylistCollaborator[];
}

const props = withDefaults(defineProps<Props>(), { playlistName: '', owner: undefined });

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'saved'): void;
}>();

const searchQuery = ref('');
const searchResults = ref<UserSearchResult[]>([]);
const isSearching = ref(false);
const isSaving = ref(false);
const toast = useToast();
const { t } = useI18n();

let searchRequestId = 0;

const searchUsers = async (): Promise<void> => {
  const currentQuery = searchQuery.value;
  if (currentQuery.length < 2) {
    searchRequestId++;
    isSearching.value = false;
    searchResults.value = [];
    return;
  }
  const requestId = ++searchRequestId;
  isSearching.value = true;
  try {
    const res = await $fetch<{ users: UserSearchResult[] }>(
      `/api/user/search?q=${encodeURIComponent(currentQuery)}`
    );
    if (requestId !== searchRequestId) return;
    const existingSubs = new Set([props.owner?.sub, ...props.collaborators.map((c) => c.sub)]);
    searchResults.value = res.users.filter((u) => !existingSubs.has(u.sub));
  } catch {
    if (requestId === searchRequestId) {
      toast.danger(t('playlists.collaboratorSearchFailed'));
    }
  } finally {
    if (requestId === searchRequestId) {
      isSearching.value = false;
    }
  }
};

let searchTimeout: ReturnType<typeof setTimeout> | null = null;
watch(searchQuery, () => {
  if (searchTimeout) clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    void searchUsers();
  }, 300);
});

onBeforeUnmount(() => {
  searchRequestId++;
  if (searchTimeout) {
    clearTimeout(searchTimeout);
    searchTimeout = null;
  }
});

const addCollaborator = async (sub: string): Promise<void> => {
  if (isSaving.value) return;
  isSaving.value = true;
  try {
    await $fetch(`/api/playlists/${props.playlistId}/collaborators`, {
      method: 'POST',
      body: {
        action: 'add',
        collaboratorSub: sub
      }
    });
    toast.success(t('playlists.collaboratorAdded'));
    searchQuery.value = '';
    searchResults.value = [];
    emit('saved');
  } catch (err) {
    const error = err as { data?: { statusMessage?: string } };
    toast.danger(error.data?.statusMessage || t('core.error'));
  } finally {
    isSaving.value = false;
  }
};

const removeCollaborator = async (sub: string): Promise<void> => {
  if (isSaving.value) return;
  isSaving.value = true;
  try {
    await $fetch(`/api/playlists/${props.playlistId}/collaborators`, {
      method: 'POST',
      body: {
        action: 'remove',
        collaboratorSub: sub
      }
    });
    toast.success(t('playlists.collaboratorRemoved'));
    emit('saved');
  } catch (err) {
    const error = err as { data?: { statusMessage?: string } };
    toast.danger(error.data?.statusMessage || t('core.error'));
  } finally {
    isSaving.value = false;
  }
};
</script>

<template>
  <AppModal
    :model-value="modelValue"
    :title="$t('playlists.collaborators')"
    @update:model-value="(val) => emit('update:modelValue', val)">
    <div class="collaborator-modal">
      <p class="collaborator-modal__intro">
        {{ $t('playlists.collaboratorsIntro', { name: playlistName }) }}
      </p>
      <input
        v-model="searchQuery"
        type="search"
        class="collaborator-modal__input"
        autocomplete="off"
        :aria-label="$t('playlists.collaboratorSearch')"
        :placeholder="$t('playlists.collaboratorSearch')" />

      <div v-if="searchQuery.length >= 2" class="collaborator-modal__results" aria-live="polite">
        <AppSpinner v-if="isSearching" size="sm" class="collaborator-modal__spinner" />
        <p v-else-if="searchResults.length === 0" class="collaborator-modal__note">
          {{ $t('playlists.collaboratorSearchEmpty') }}
        </p>
        <template v-else>
          <AppPersonRow
            v-for="user in searchResults"
            :key="user.sub"
            v-bind="user"
            :detail="user.isFollowed ? $t('playlists.collaboratorFollowed') : ''"
            @open="emit('update:modelValue', false)">
            <AppButton
              class="collaborator-modal__add"
              variant="secondary"
              :disabled="isSaving"
              @click="addCollaborator(user.sub)">
              {{ $t('playlists.collaboratorAdd') }}
            </AppButton>
          </AppPersonRow>
        </template>
      </div>

      <h3 class="collaborator-modal__title">{{ $t('playlists.collaboratorsInList') }}</h3>
      <AppPersonRow
        v-if="owner"
        v-bind="owner"
        :detail="$t('playlists.collaboratorOwner')"
        @open="emit('update:modelValue', false)" />
      <p v-if="collaborators.length === 0" class="collaborator-modal__note">
        {{ $t('playlists.collaboratorsEmpty') }}
      </p>
      <AppPersonRow
        v-for="user in collaborators"
        :key="user.sub"
        :sub="user.sub"
        :name="user.name"
        :picture="user.picture"
        :detail="
          user.addedCount ? $t('playlists.collaboratorAddedCount', { count: user.addedCount }) : ''
        "
        @open="emit('update:modelValue', false)">
        <button
          type="button"
          class="collaborator-modal__remove"
          :disabled="isSaving"
          :aria-label="$t('playlists.collaboratorRemove', { name: user.name })"
          @click="removeCollaborator(user.sub)">
          <AppIcon name="ph:x" />
        </button>
      </AppPersonRow>
    </div>
  </AppModal>
</template>

<style scoped lang="scss">
.collaborator-modal {
  &__intro {
    margin: 0 0 var(--space-3);
    color: var(--color-text-secondary);
  }

  &__input {
    box-sizing: border-box;
    width: 100%;
    height: 48px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-md);
    background: var(--color-surface-hover);
    color: var(--color-text-primary);
    font: inherit;
    font-size: var(--text-base);

    &::placeholder {
      color: var(--color-text-secondary);
      opacity: 1;
    }
  }

  &__results {
    margin-top: var(--space-2);
  }

  &__spinner {
    display: block;
    margin: var(--space-4) auto;
  }

  &__title {
    margin: var(--space-4) 0 var(--space-1);
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-normal);
  }

  &__note {
    margin: var(--space-3) 0;
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }

  &__remove {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-control);
    background: none;
    color: var(--color-text-primary);
    font-size: 1.125rem;
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover);
    }
  }
}
</style>
