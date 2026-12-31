<script setup lang="ts">
import { COVER_WALL } from '../constants/artwork';
</script>

<template>
  <div class="login-artwork">
    <svg class="login-artwork__symbols" aria-hidden="true">
      <symbol id="login-cover-0" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#e9dfc9" />
        <circle cx="50" cy="58" r="30" fill="#d8361f" />
        <path d="M0 70h100v30H0z" fill="#1b2a41" />
      </symbol>
      <symbol id="login-cover-1" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#0f4c81" />
        <path d="M0 40q25-22 50 0t50 0v60H0z" fill="#3f8fc4" />
        <path d="M0 62q25-22 50 0t50 0v38H0z" fill="#d9ecf5" />
      </symbol>
      <symbol id="login-cover-2" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#f2b632" />
        <path d="M50 12 88 88H12z" fill="#1d1d1b" />
        <circle cx="50" cy="64" r="11" fill="#f2b632" />
      </symbol>
      <symbol id="login-cover-3" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#1f3d2b" />
        <path d="M50 95V30" stroke="#d7e4c0" stroke-width="3" />
        <path
          d="M50 60C20 58 18 34 20 22c22 2 32 18 30 38zM50 74c26-2 32-22 30-36-20 2-32 16-30 36z"
          fill="#8fb573" />
      </symbol>
      <symbol id="login-cover-4" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#e8e8e6" />
        <path d="M14 14h34v34H14zM52 52h34v34H52z" fill="#111" />
        <circle cx="69" cy="31" r="17" fill="#d8361f" />
        <circle cx="31" cy="69" r="17" fill="#2456a6" />
      </symbol>
      <symbol id="login-cover-5" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#c8553d" />
        <path d="M0 100 34 42l20 30 16-22 30 50z" fill="#5b1f18" />
        <circle cx="74" cy="24" r="10" fill="#f6d8ae" />
      </symbol>
      <symbol id="login-cover-6" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#22262b" />
        <g stroke="#e6e2d8" stroke-width="3">
          <path d="M15 50h8M27 34v32M37 22v56M47 40v20M57 14v72M67 30v40M77 42v16M87 47v6" />
        </g>
      </symbol>
      <symbol id="login-cover-7" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#f0c7bd" />
        <circle cx="38" cy="50" r="27" fill="#a63446" />
        <circle cx="62" cy="50" r="27" fill="#25424a" fill-opacity=".85" />
      </symbol>
      <symbol id="login-cover-8" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#0c2d34" />
        <circle cx="68" cy="30" r="16" fill="#f3ead2" />
        <path d="M0 78h100M0 86h100M0 94h100" stroke="#6fa3a5" stroke-width="2" />
        <path d="M20 78V46h14v32M42 78V56h12v22" fill="#6fa3a5" />
      </symbol>
      <symbol id="login-cover-9" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#d7d2c4" />
        <path d="M10 90C10 40 40 10 90 10v22C54 32 32 54 32 90z" fill="#33507a" />
        <path d="M44 90c0-28 18-46 46-46v20c-16 0-26 10-26 26z" fill="#d9822b" />
      </symbol>
      <symbol id="login-cover-10" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#4a5a6a" />
        <path d="M14 40a36 30 0 0 1 72 0z" fill="#f2c14e" />
        <path d="M50 40v38q0 8-9 8" stroke="#f3efe4" stroke-width="4" fill="none" />
      </symbol>
      <symbol id="login-cover-11" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#e4572e" />
        <circle cx="50" cy="50" r="32" fill="none" stroke="#fbe9d0" stroke-width="12" />
        <circle cx="50" cy="50" r="9" fill="#28190e" />
      </symbol>
    </svg>
    <div class="login-artwork__wall">
      <svg
        v-for="(cover, position) in COVER_WALL"
        :key="position"
        class="login-artwork__cover"
        viewBox="0 0 100 100"
        aria-hidden="true">
        <use :href="`#login-cover-${cover}`" />
      </svg>
    </div>
  </div>
</template>

<style scoped lang="scss">
.login-artwork {
  &__symbols {
    position: absolute;
    width: 0;
    height: 0;
  }

  &__wall {
    position: absolute;
    inset: 0 0 auto;
    display: grid;
    grid-template-columns: repeat(3, 1fr);

    @media (max-width: 800px) {
      grid-template-columns: repeat(4, 1fr);
    }
  }

  &__cover {
    display: block;
    width: 100%;
    aspect-ratio: 1;
  }
}

[data-layout='cover'] {
  .login-artwork__wall {
    inset: -22% -16% auto;
    grid-template-columns: repeat(4, 1fr);
    gap: 1.375rem;
    transform: rotate(-12deg);

    @media (max-width: 800px) {
      inset: -30% -12% auto;
      gap: 0.75rem;
    }
  }

  .login-artwork__cover {
    border-radius: var(--radius-md);
  }
}

[data-layout='studio'] {
  .login-artwork__wall {
    inset: 1.5rem 1.5rem auto;
    grid-template-columns: repeat(5, 1fr);
    gap: 1rem;

    @media (max-width: 800px) {
      inset: 0.75rem 0.75rem auto;
      grid-template-columns: repeat(4, 1fr);
      gap: 0.625rem;
    }
  }

  .login-artwork__cover {
    border-radius: var(--radius-sm);
  }
}
</style>
