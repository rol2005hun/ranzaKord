<script setup lang="ts">
interface Props {
  sub: string;
  name: string;
  picture?: string;
  detail?: string;
}

const props = withDefaults(defineProps<Props>(), { picture: '', detail: '' });

const emit = defineEmits<{
  open: [];
}>();

const { primeTitlebarMeta } = useTitlebarMeta();

function open(): void {
  primeTitlebarMeta(`/user/${props.sub}`, {
    title: props.name,
    image: props.picture || undefined,
    icon: 'ph:user-circle',
    rounded: true
  });
  emit('open');
}
</script>

<template>
  <div class="person-row">
    <NuxtLink :to="`/user/${props.sub}`" class="person-row__link" @click="open">
      <span class="person-row__avatar">
        <img v-if="props.picture" :src="props.picture" alt="" loading="lazy" />
        <AppIcon v-else name="ph:user-fill" />
      </span>
      <span class="person-row__text">
        <span class="person-row__name">
          <span class="person-row__label">{{ props.name }}</span>
          <slot name="badge" />
        </span>
        <span v-if="props.detail" class="person-row__detail">{{ props.detail }}</span>
      </span>
    </NuxtLink>
    <slot />
  </div>
</template>

<style scoped lang="scss">
.person-row {
  --btn-radius: var(--radius-control);
  --btn-border-width: 0;
  --btn-padding-y-md: 0.75rem;
  --btn-secondary-background: var(--color-surface-hover);
  --btn-secondary-background-hover: color-mix(in srgb, var(--color-text-primary) 26%, transparent);

  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: 7px 0;

  &__link {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    color: var(--color-text-primary);
    text-decoration: none;

    &:hover .person-row__label {
      text-decoration: underline;
    }
  }

  &__avatar {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 44px;
    height: 44px;
    overflow: hidden;
    border-radius: var(--radius-full);
    background: var(--color-surface-hover);
    color: var(--color-text-secondary);
    font-size: 1.25rem;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  &__name {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-weight: var(--font-weight-medium);
  }

  &__label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__detail {
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }
}
</style>
