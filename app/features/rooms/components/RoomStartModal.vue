<script setup lang="ts">
import type { RoomSettings } from '#shared/types/room.types';

const CODE_LENGTH = 6;

const roomStore = useRoomStore();
const layoutStore = useLayoutStore();
const { openRoom, joinRoom, getErrorText } = useRoom();

const settings = ref<RoomSettings>({ mode: 'leader', maxMembers: 10 });
const code = ref('');
const errorText = ref('');
const isBusy = ref(false);

const canJoin = computed(() => code.value.trim().length === CODE_LENGTH && !isBusy.value);

async function enter(action: () => Promise<void>): Promise<void> {
  if (isBusy.value) return;
  isBusy.value = true;
  errorText.value = '';
  try {
    await action();
    roomStore.isStartOpen = false;
    code.value = '';
    if (window.innerWidth > 768) layoutStore.openRightSidebar('room');
  } catch (error) {
    errorText.value = getErrorText(error);
  } finally {
    isBusy.value = false;
  }
}
</script>

<template>
  <AppModal v-model="roomStore.isStartOpen" :title="$t('rooms.title')">
    <div class="room-start">
      <p class="room-start__intro">{{ $t('rooms.intro') }}</p>
      <h3 class="room-start__heading">{{ $t('rooms.whoControls') }}</h3>
      <RoomSettingsFields v-bind="settings" @change="settings = { ...settings, ...$event }" />
      <AppButton
        class="room-start__open"
        size="lg"
        :disabled="isBusy"
        @click="enter(() => openRoom(settings))">
        {{ $t('rooms.open') }}
      </AppButton>

      <form class="room-start__join" @submit.prevent="canJoin && enter(() => joinRoom(code))">
        <label for="room-code" class="room-start__heading">{{ $t('rooms.gotCode') }}</label>
        <div class="room-start__row">
          <input
            id="room-code"
            v-model="code"
            class="room-start__code"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            :maxlength="CODE_LENGTH"
            :placeholder="$t('rooms.code')" />
          <AppButton type="submit" variant="secondary" :disabled="!canJoin">
            {{ $t('rooms.enter') }}
          </AppButton>
        </div>
      </form>
      <p v-if="errorText" class="room-start__error" role="alert">{{ errorText }}</p>
      <p class="room-start__note">{{ $t('rooms.effectsNote') }}</p>
    </div>
  </AppModal>
</template>

<style scoped lang="scss">
.room-start {
  --btn-radius: var(--radius-control);
  --btn-border-width: 0;
  --btn-secondary-background: var(--color-surface-raised);

  &__intro {
    margin: 0 0 var(--space-5);
    color: var(--color-text-secondary);
  }

  &__heading {
    display: block;
    margin: 0 0 var(--space-3);
    font-size: var(--text-sm);
    font-weight: var(--font-weight-medium);
  }

  &__open {
    width: 100%;
    min-height: 52px;
    margin-top: var(--space-3);
  }

  &__join {
    margin-top: var(--space-6);
    padding-top: var(--space-5);
    border-top: 1px solid var(--color-border);
  }

  &__row {
    display: flex;
    gap: var(--space-3);
  }

  &__code {
    box-sizing: border-box;
    flex: 1;
    min-width: 0;
    height: 48px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-md);
    background: var(--color-surface-hover);
    color: var(--color-text-primary);
    font: inherit;
    font-size: 1.125rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;

    &::placeholder {
      color: var(--color-text-secondary);
      letter-spacing: normal;
      opacity: 1;
      text-transform: none;
    }
  }

  &__error {
    margin: var(--space-3) 0 0;
    color: var(--color-warning);
    font-size: var(--text-sm);
  }

  &__note {
    margin: var(--space-5) 0 0;
    color: var(--color-text-secondary);
    font-size: 0.8125rem;
    line-height: 1.4;
  }
}
</style>
