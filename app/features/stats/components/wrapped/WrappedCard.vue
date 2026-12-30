<script setup lang="ts">
import type { WrappedCardContent } from '../../types/stats.types';

interface Props {
  content: WrappedCardContent;
}

defineProps<Props>();
</script>

<template>
  <div class="wrapped-card">
    <div class="wrapped-card__head">
      <strong>{{ content.title }}</strong>
      <span>{{ content.total }}</span>
    </div>
    <div class="wrapped-card__images">
      <span v-for="url in content.imageUrls" :key="url" class="wrapped-card__image">
        <AppCoverImage :src="url" />
      </span>
    </div>
    <div class="wrapped-card__columns">
      <div v-for="column in content.columns" :key="column.heading" class="wrapped-card__column">
        <strong>{{ column.heading }}</strong>
        <span v-for="item in column.items" :key="item" class="wrapped-card__item">{{ item }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.wrapped-card {
  box-sizing: border-box;
  width: min(100%, 400px, 100cqh - 330px);
  min-width: 236px;
  margin: 0 auto;
  padding: 24px;
  border-radius: 24px;
  background: var(--slide-card);
  color: var(--slide-card-text);
  font-size: var(--text-sm);
  line-height: 1.55;

  &__head {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    font-size: 15px;
  }

  &__images {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin: 16px 0;
  }

  &__image {
    aspect-ratio: 1;
    border-radius: 10px;
  }

  &__columns {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }

  &__column {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  &__item {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

@container wrapped (max-width: 700px) {
  .wrapped-card {
    width: clamp(150px, 60cqh - 214px, 236px);
    min-width: 0;
    padding: 16px;
    font-size: var(--text-xs);

    &__head {
      font-size: var(--text-xs);
    }

    &__images {
      margin: 12px 0;
    }
  }
}

@container wrapped (max-width: 700px) and (max-height: 700px) {
  .wrapped-card {
    width: 170px;
    white-space: nowrap;

    &__images {
      margin-bottom: 0;
    }

    &__columns {
      display: none;
    }
  }
}
</style>
