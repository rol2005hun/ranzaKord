<script setup lang="ts">
import type { CreatePlaylistPayload } from '../types/playlists.types';

interface Props {
  open: boolean;
  editId?: string;
  initialName?: string;
  initialDescription?: string;
  initialImageUrl?: string;
  initialIsPublic?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  editId: undefined,
  initialName: '',
  initialDescription: '',
  initialImageUrl: '',
  initialIsPublic: false
});

const emit = defineEmits<{
  close: [];
  created: [id: string];
  saved: [];
}>();

const store = usePlaylistsStore();

const name = ref(props.initialName);
const description = ref(props.initialDescription);
const imageUrl = ref(props.initialImageUrl);
const imagePreview = ref(props.initialImageUrl);
const isPublic = ref(props.initialIsPublic);
const isUploading = ref(false);
const isSaving = ref(false);
const nameInputRef = ref<HTMLInputElement | null>(null);

const canSubmit = computed(
  () => name.value.trim().length > 0 && !isSaving.value && !isUploading.value
);

watch(
  () => props.open,
  (val) => {
    if (val) {
      name.value = props.initialName;
      description.value = props.initialDescription;
      imageUrl.value = props.initialImageUrl;
      imagePreview.value = props.initialImageUrl;
      isPublic.value = props.initialIsPublic;
      nextTick(() => nameInputRef.value?.focus());
    }
  }
);

async function onFileChange(e: Event): Promise<void> {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (ev) => {
    const base64 = ev.target?.result as string;
    imagePreview.value = base64;
    isUploading.value = true;
    try {
      const result = await $fetch<{ url: string }>('/api/upload/image', {
        method: 'POST',
        body: { image: base64 }
      });
      imageUrl.value = result.url;
    } catch {
      imagePreview.value = imageUrl.value;
    } finally {
      isUploading.value = false;
    }
  };
  reader.readAsDataURL(file);
}

async function submit(): Promise<void> {
  if (!canSubmit.value) return;
  isSaving.value = true;
  try {
    const payload: CreatePlaylistPayload = {
      name: name.value,
      description: description.value,
      imageUrl: imageUrl.value,
      isPublic: isPublic.value
    };

    if (props.editId) {
      await store.update(props.editId, payload);
      emit('saved');
      emit('close');
    } else {
      const created = await store.create(payload);
      if (created) emit('created', created.id);
    }
  } finally {
    isSaving.value = false;
  }
}
</script>

<template>
  <AppModal
    :model-value="open"
    :title="editId ? $t('playlists.editPlaylist') : $t('playlists.newPlaylist')"
    modal-class="playlist-modal-dialog"
    @update:model-value="
      (val) => {
        if (!val) emit('close');
      }
    ">
    <form id="playlist-form" class="playlist-modal" @submit.prevent="submit">
      <label class="playlist-modal__cover">
        <input
          type="file"
          accept="image/*"
          class="playlist-modal__file"
          :aria-label="imagePreview ? $t('playlists.changeImage') : $t('playlists.uploadImage')"
          @change="onFileChange" />
        <img v-if="imagePreview" :src="imagePreview" alt="" class="playlist-modal__image" />
        <span
          class="playlist-modal__upload"
          :class="{
            'playlist-modal__upload--over': imagePreview,
            'playlist-modal__upload--busy': isUploading
          }">
          <AppSpinner v-if="isUploading" size="sm" />
          <AppIcon v-else name="ph:image" class="playlist-modal__upload-icon" />
          {{ imagePreview ? $t('playlists.changeImage') : $t('playlists.uploadImage') }}
        </span>
      </label>

      <div class="playlist-modal__fields">
        <div class="playlist-modal__field">
          <label class="playlist-modal__label" for="playlist-name">
            {{ $t('playlists.playlistName') }}
          </label>
          <input
            id="playlist-name"
            ref="nameInputRef"
            v-model="name"
            class="playlist-modal__input"
            type="text"
            autocomplete="off"
            :placeholder="$t('playlists.namePlaceholder')"
            maxlength="100" />
        </div>
        <div class="playlist-modal__field playlist-modal__field--grow">
          <label class="playlist-modal__label" for="playlist-description">
            {{ $t('playlists.playlistDescription') }}
          </label>
          <textarea
            id="playlist-description"
            v-model="description"
            class="playlist-modal__input playlist-modal__input--area"
            :placeholder="$t('playlists.descriptionPlaceholder')"
            rows="2"
            maxlength="300" />
        </div>
      </div>

      <div class="playlist-modal__public">
        <AppIcon
          :name="isPublic ? 'ph:globe-simple' : 'ph:lock-simple'"
          class="playlist-modal__public-icon" />
        <label class="playlist-modal__public-text" for="playlist-public-toggle">
          <span class="playlist-modal__public-title">{{ $t('playlists.isPublicLabel') }}</span>
          <span class="playlist-modal__public-hint">
            {{ isPublic ? $t('playlists.publicHint') : $t('playlists.privateHint') }}
          </span>
        </label>
        <AppToggle id="playlist-public-toggle" v-model="isPublic" />
      </div>
    </form>

    <template #footer>
      <button
        type="button"
        class="playlist-modal__btn playlist-modal__btn--ghost"
        @click="emit('close')">
        {{ $t('core.actions.cancel') }}
      </button>
      <button
        type="submit"
        form="playlist-form"
        class="playlist-modal__btn playlist-modal__btn--primary"
        :disabled="!canSubmit">
        <AppSpinner v-if="isSaving" size="sm" />
        {{
          isSaving
            ? $t('playlists.saving')
            : editId
              ? $t('core.actions.save')
              : $t('playlists.createAction')
        }}
      </button>
    </template>
  </AppModal>
</template>

<style scoped lang="scss">
:deep(.playlist-modal-dialog) {
  max-width: 560px;
}

.playlist-modal {
  display: grid;
  grid-template-columns: 184px minmax(0, 1fr);
  gap: var(--space-5);

  &__cover {
    position: relative;
    display: block;
    width: 184px;
    height: 184px;
    overflow: hidden;
    border-radius: var(--radius-lg);
    background: var(--color-surface-hover);
    cursor: pointer;

    &:focus-within {
      outline: 2px solid var(--color-text-primary);
      outline-offset: 2px;
    }

    &:hover .playlist-modal__upload,
    &:focus-within .playlist-modal__upload {
      opacity: 1;
    }

    &:hover .playlist-modal__upload:not(.playlist-modal__upload--over) {
      color: var(--color-text-primary);
    }
  }

  &__file {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }

  &__image {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
  }

  &__upload {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    padding: var(--space-3);
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    text-align: center;
    pointer-events: none;
    transition:
      opacity var(--transition-fast),
      color var(--transition-fast);

    &--over {
      background: rgb(0 0 0 / 60%);
      color: #fff;
      opacity: 0;
    }

    &--busy {
      opacity: 1;
    }
  }

  &__upload-icon {
    font-size: 2rem;
  }

  &__fields {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
  }

  &__field {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);

    &--grow {
      flex: 1;
    }
  }

  &__label {
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
  }

  &__input {
    box-sizing: border-box;
    width: 100%;
    height: 44px;
    padding: 0 var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-bg);
    color: var(--color-text-primary);
    font: inherit;
    font-size: 1rem;
    transition: border-color var(--transition-fast);

    &::placeholder {
      color: var(--color-text-secondary);
    }

    &:focus {
      border-color: var(--color-text-primary);
      outline: none;
    }

    &--area {
      flex: 1;
      height: auto;
      min-height: 72px;
      padding: var(--space-2) var(--space-3);
      line-height: 1.5;
      resize: none;
    }
  }

  &__public {
    display: flex;
    grid-column: 1 / -1;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
  }

  &__public-icon {
    flex-shrink: 0;
    font-size: 1.375rem;
  }

  &__public-text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    cursor: pointer;
  }

  &__public-title {
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
  }

  &__public-hint {
    color: var(--color-text-secondary);
    font-size: var(--text-xs);
  }

  &__btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    height: 44px;
    padding: 0 var(--space-6);
    border: 0;
    border-radius: var(--radius-control);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-semibold);
    cursor: pointer;

    &--ghost {
      background: none;
      color: var(--color-text-primary);

      &:hover {
        background: var(--color-surface-hover);
      }
    }

    &--primary {
      background: var(--color-primary);
      color: var(--color-primary-foreground);
      --spinner-color: currentColor;

      &:hover:not(:disabled) {
        background: var(--color-primary-hover);
      }

      &:disabled {
        background: var(--color-surface-hover);
        color: var(--color-text-secondary);
        cursor: default;
      }
    }
  }

  @media (max-width: 576px) {
    grid-template-columns: minmax(0, 1fr);

    &__cover {
      width: 148px;
      height: 148px;
      justify-self: center;
    }

    &__btn {
      flex: 1;
      padding: 0 var(--space-3);
    }
  }
}
</style>
