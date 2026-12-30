<script setup lang="ts">
import { getArtistPath } from '../../utils/wrapped';

import type { ArtistImageMap, MusicTwinMatch } from '../../types/stats.types';

import WrappedSlide from './WrappedSlide.vue';

interface Props {
  twin?: MusicTwinMatch | null;
  artistImages: ArtistImageMap;
}

const props = defineProps<Props>();

const { t } = useI18n({ useScope: 'global' });
const { currentUser } = useAuth();

const twinName = computed<string>(() =>
  props.twin && !props.twin.isPrivate && props.twin.name
    ? props.twin.name
    : t('stats.wrapped.twin.anonymousName')
);
const canOpenTwin = computed<boolean>(() => Boolean(props.twin?.name) && !props.twin?.isPrivate);
</script>

<template>
  <WrappedSlide
    v-if="twin"
    :title="$t('stats.wrapped.twin.title', { name: twinName })"
    :text="$t('stats.wrapped.twin.text')">
    <ul class="slide-twin__artists">
      <li v-for="artist in twin.sharedArtists" :key="artist" class="slide-twin__artist">
        <span class="slide-twin__artist-image">
          <AppCoverImage
            :src="artistImages[artist]"
            :is-pending="artistImages[artist] === undefined">
            {{ artist.charAt(0) }}
          </AppCoverImage>
        </span>
        <NuxtLink :to="getArtistPath(artist)" class="slide-twin__artist-link">
          {{ artist }}
        </NuxtLink>
      </li>
    </ul>
    <NuxtLink
      v-if="canOpenTwin"
      id="wrapped-open-twin"
      :to="`/user/${twin.userId}`"
      class="slide-twin__profile">
      {{ $t('stats.wrapped.twin.openProfile') }}
      <AppIcon name="ph:arrow-right-bold" />
    </NuxtLink>
    <template #aside>
      <div class="slide-twin__pair">
        <span class="slide-twin__person">
          <AppCoverImage :src="currentUser?.picture || undefined">
            {{ (currentUser?.name ?? '').charAt(0).toUpperCase() }}
          </AppCoverImage>
        </span>
        <span class="slide-twin__person slide-twin__person--twin">
          <AppCoverImage :src="twin.picture || undefined">
            {{ twinName.charAt(0).toUpperCase() }}
          </AppCoverImage>
        </span>
        <span
          class="slide-twin__match"
          role="img"
          :aria-label="$t('stats.wrapped.twin.match', { percent: twin.matchPercent })">
          {{ twin.matchPercent }}%
        </span>
      </div>
    </template>
  </WrappedSlide>
  <WrappedSlide
    v-else
    title-size="lg"
    :title="$t('stats.wrapped.twin.soloTitle')"
    :text="$t('stats.wrapped.twin.soloText')" />
</template>

<style scoped lang="scss">
.slide-twin {
  &__artists {
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 18px;
  }

  &__artist {
    position: relative;
    display: flex;
    align-items: center;
    gap: 14px;
  }

  &__artist-link {
    color: inherit;
    text-decoration: none;

    &::after {
      content: '';
      position: absolute;
      inset: 0;
    }

    &:hover {
      text-decoration: underline;
    }
  }

  &__profile {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    gap: 10px;
    height: 46px;
    padding: 0 22px;
    border-radius: var(--radius-control);
    background: var(--slide-fg);
    color: var(--slide-bg);
    font-weight: var(--font-weight-semibold);
    text-decoration: none;
  }

  &__artist-image {
    flex: none;
    width: 52px;
    height: 52px;
    border-radius: 50%;
  }

  &__pair {
    position: relative;
    aspect-ratio: 1.25;
  }

  &__person {
    position: absolute;
    top: 8%;
    left: 0;
    width: 58%;
    aspect-ratio: 1;
    border-radius: 50%;
    font-size: clamp(36px, 9cqw, 130px);

    &--twin {
      inset: auto 0 0 auto;
    }
  }

  &__match {
    position: absolute;
    top: 50%;
    left: 50%;
    padding: 0.2em 0.6em;
    border-radius: 999px;
    background: var(--slide-fg);
    color: var(--slide-bg);
    font-size: clamp(24px, 4cqw, 56px);
    font-weight: var(--font-weight-heading);
    letter-spacing: -0.04em;
    line-height: 1.4;
    transform: translate(-50%, -50%);
  }
}

@container wrapped (max-width: 700px) and (max-height: 700px) {
  .slide-twin {
    &__artists {
      gap: 8px;
      font-size: 16px;
    }

    &__artist-image {
      width: 36px;
      height: 36px;
    }
  }
}
</style>
