<script setup lang="ts">
import { isTauriApp, openExternalUrl } from '@/utils/tauri';

interface Props {
  videoId: string;
  title: string;
}

const props = defineProps<Props>();

const url = computed(
  () => `https://music.youtube.com/watch?v=${encodeURIComponent(props.videoId)}`
);

function onClick(event: MouseEvent): void {
  if (!isTauriApp()) return;
  event.preventDefault();
  void openExternalUrl(url.value);
}
</script>

<template>
  <a
    :href="url"
    target="_blank"
    rel="noopener noreferrer"
    class="app-song-link"
    :aria-label="$t('core.openSong', { title })"
    @click.stop="onClick">
    {{ title }}
  </a>
</template>

<style scoped lang="scss">
.app-song-link {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  color: inherit;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}
</style>
