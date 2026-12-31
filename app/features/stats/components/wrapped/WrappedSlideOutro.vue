<script setup lang="ts">
import { isTauriApp, isTauriDesktopApp } from '@/utils/tauri';

import { saveWrappedCard } from '../../utils/wrappedCard';

import type { WrappedCardContent } from '../../types/stats.types';

import WrappedCard from './WrappedCard.vue';
import WrappedSlide from './WrappedSlide.vue';

interface Props {
  card: WrappedCardContent;
}

const props = defineProps<Props>();
const emit = defineEmits<{ play: [] }>();

const { t } = useI18n({ useScope: 'global' });
const toast = useToast();
const isSaving = ref(false);
const canSaveImage = !isTauriApp() || isTauriDesktopApp();

async function saveImage(): Promise<void> {
  if (isSaving.value) return;
  isSaving.value = true;
  try {
    await saveWrappedCard(props.card);
  } catch {
    toast.danger(t('stats.wrapped.outro.saveFailed'));
  } finally {
    isSaving.value = false;
  }
}
</script>

<template>
  <WrappedSlide
    is-aside-wide
    title-size="lg"
    :title="$t('stats.wrapped.outro.title')"
    :text="$t('stats.wrapped.outro.text')">
    <div class="slide-outro__actions">
      <button
        id="wrapped-play-all-btn"
        type="button"
        class="slide-outro__button slide-outro__button--primary"
        @click="emit('play')">
        <AppIcon name="ph:play-fill" />
        {{ $t('stats.wrapped.outro.playAll') }}
      </button>
      <button
        v-if="canSaveImage"
        id="wrapped-save-btn"
        type="button"
        class="slide-outro__button"
        :aria-busy="isSaving"
        @click="saveImage">
        <AppSpinner v-if="isSaving" size="sm" />
        <AppIcon v-else name="ph:download-simple-bold" />
        {{ $t('stats.wrapped.outro.saveImage') }}
      </button>
    </div>
    <template #aside><WrappedCard :content="card" /></template>
  </WrappedSlide>
</template>

<style scoped lang="scss">
.slide-outro {
  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  &__button {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    height: 46px;
    padding: 0 22px;
    border: 0;
    border-radius: var(--radius-control);
    background: var(--slide-control);
    color: var(--slide-fg);
    font: inherit;
    font-weight: var(--font-weight-semibold);
    cursor: pointer;

    &--primary {
      background: var(--slide-fg);
      color: var(--slide-bg);
    }
  }
}
</style>
