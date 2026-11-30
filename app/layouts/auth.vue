<template>
  <main class="auth-layout" :aria-label="$t('auth.login.title')">
    <slot />
  </main>
</template>

<style lang="scss" scoped>
.auth-layout {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  padding-top: var(--titlebar-height, 0px);
  box-sizing: border-box;
  background: var(--color-bg, #09090f);
  overflow: hidden;
}
</style>
