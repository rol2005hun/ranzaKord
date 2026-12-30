<script setup lang="ts">
interface Props {
  url: string;
}

const props = defineProps<Props>();

const fieldRef = ref<HTMLInputElement | null>(null);
const isCopied = ref(false);

function selectLink(): void {
  fieldRef.value?.select();
}

async function copyLink(): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.url);
    isCopied.value = true;
  } catch {
    selectLink();
    isCopied.value = document.execCommand('copy');
  }
}
</script>

<template>
  <div class="login-link">
    <p class="login-link__hint">{{ $t('auth.login.linkHint') }}</p>
    <div class="login-link__row">
      <input
        ref="fieldRef"
        class="login-link__field"
        type="text"
        readonly
        :value="props.url"
        :aria-label="$t('auth.login.linkLabel')"
        @focus="selectLink" />
      <button type="button" class="login-link__copy" @click="copyLink">
        <AppIcon :name="isCopied ? 'ph:check' : 'ph:copy'" />
        <span aria-live="polite">
          {{ $t(isCopied ? 'auth.login.linkCopied' : 'auth.login.copyLink') }}
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.login-link {
  width: 100%;

  &__hint {
    margin: 0 0 var(--space-2);
    color: var(--color-text-secondary);
    font-size: var(--text-sm);
  }

  &__row {
    display: flex;
    gap: var(--space-2);
  }

  &__field {
    flex: 1;
    min-width: 0;
    height: 44px;
    padding: 0 var(--space-3);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-bg);
    color: var(--color-text-secondary);
    font: inherit;
    font-size: var(--text-sm);
    text-overflow: ellipsis;
  }

  &__copy {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--space-2);
    height: 44px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-md);
    background: var(--color-surface-raised);
    color: var(--color-text-primary);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
    cursor: pointer;

    &:hover {
      background: var(--color-surface-hover);
    }
  }
}
</style>
