import os from 'node:os';
import pkg from './package.json' with { type: 'json' };

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',

  spaLoadingTemplate: 'spa-loading-template.html',

  app: {
    head: {
      titleTemplate: '%s | ranzaKord',
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
      meta: [
        { name: 'theme-color', content: '#0d0e12' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' }
      ],
      link: [
        { rel: 'icon', type: 'image/webp', href: '/logo.webp' },
        { rel: 'manifest', href: '/manifest.json' },
        { rel: 'apple-touch-icon', href: '/pwa-192x192.png' }
      ],
      style: [
        {
          innerHTML: `
            @media (display-mode: standalone), (display-mode: window-controls-overlay), (display-mode: minimal-ui) {
              .app-navbar__download-btn {
                display: none !important;
              }
            }
            html.is-pwa .app-navbar__download-btn,
            html.is-tauri .app-navbar__download-btn {
              display: none !important;
            }
          `
        }
      ],
      script: [
        { src: 'https://ranzak.dev/global-inject.js', defer: true },
        {
          innerHTML: `
            (function() {
              try {
                var isTauri = '__TAURI_INTERNALS__' in window || window.location.origin.includes('tauri.localhost') || window.location.protocol === 'tauri:';
                if (isTauri) {
                  window.isTauri = true;
                  if (!/android|ios|iphone|ipad/i.test(navigator.userAgent)) {
                    document.documentElement.classList.add('is-tauri');
                  }
                }
                var isPwa = (window.matchMedia && (
                  window.matchMedia('(display-mode: standalone)').matches ||
                  window.matchMedia('(display-mode: window-controls-overlay)').matches ||
                  window.matchMedia('(display-mode: minimal-ui)').matches
                )) || Boolean(navigator.standalone);
                if (isPwa) {
                  window.isPwa = true;
                  document.documentElement.classList.add('is-pwa');
                }
                var appearance = {};
                try {
                  appearance = JSON.parse(decodeURIComponent(document.cookie.match(/(?:^|; )appearance=([^;]+)/)?.[1] || '{}')) || {};
                } catch (e) {}
                var legacyTheme = document.cookie.match(/(?:^|; )theme-id=([^;]+)/)?.[1];
                var isLegacyLight = legacyTheme === 'light' || legacyTheme === 'ocean' || legacyTheme === 'rose';
                document.documentElement.setAttribute('data-theme', appearance.theme || (isLegacyLight ? 'light' : 'black'));
                document.documentElement.setAttribute('data-layout', appearance.layout || 'calm');
                
                if (!window.crypto) window.crypto = {};
                if (!window.crypto.randomUUID) {
                  window.crypto.randomUUID = function() {
                    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
                      var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
                      return v.toString(16);
                    });
                  };
                }

                window.addEventListener('beforeinstallprompt', function(e) {
                  e.preventDefault();
                  window.__deferredPrompt = e;
                });
              } catch (e) {}
            })();
          `
        }
      ]
    }
  },

  fonts: {
    defaults: {
      weights: ['400 900'],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext']
    }
  },

  devtools: { enabled: true },
  srcDir: 'app/',
  serverDir: 'server/',

  modules: [
    '@nuxt/eslint',
    '@nuxt/fonts',

    '@nuxt/icon',
    '@nuxt/image',
    '@nuxt/scripts',
    '@nuxt/test-utils',
    '@nuxt/a11y',
    '@nuxtjs/i18n',
    '@pinia/nuxt',
    '@pinia/colada-nuxt',
    '@vueuse/nuxt',
    '@nuxtjs/seo',
    'pinia-plugin-persistedstate/nuxt'
  ],

  runtimeConfig: {
    mongodbUri: '',
    sessionSecret: process.env.NUXT_SESSION_SECRET,
    ranzakonnectDomain: '',
    ranzakonnectClientId: '',
    ranzakonnectClientSecret: '',
    imgurClientId: '',
    rapidapiKey: '',
    setlistFmApiKey: '',
    public: {
      baseUrl: process.env.NUXT_PUBLIC_BASE_URL || '',
      siteUrl: process.env.NUXT_SITE_URL || 'https://kord.ranzak.dev',
      appVersion: pkg.version
    }
  },

  ssr: process.env.NUXT_SSR === 'true',
  nitro: {
    preset:
      process.env.NITRO_PRESET ||
      (process.env.NETLIFY
        ? 'netlify'
        : process.env.NUXT_SSR === 'true'
          ? 'node-server'
          : 'static'),
    output: {
      publicDir: process.env.NUXT_SSR === 'true' ? undefined : 'dist'
    },
    experimental: {
      wasm: true
    },
    compressPublicAssets: { gzip: true, brotli: true },
    minify: true,
    storage: {
      cache: {
        driver: 'lruCache',
        max: 1000
      }
    },
    externals: {
      external: ['mongoose']
    }
  },

  routeRules: {
    '/api/**': { cors: true },
    '/auth/**': { cors: true },
    '/_nuxt/**': { headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } },
    '/logo.webp': { headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } },
    '/sitemap.xml': { prerender: false },
    '/__sitemap__/style.xsl': { prerender: false }
  },

  image: {
    provider: 'none',
    domains: [
      'lh3.googleusercontent.com',
      'lh4.googleusercontent.com',
      'lh5.googleusercontent.com',
      'lh6.googleusercontent.com',
      'yt3.googleusercontent.com',
      'yt4.googleusercontent.com',
      'i.ytimg.com',
      'image-cdn-ak.spotifycdn.com',
      'i.scdn.co',
      'mosaic.scdn.co',
      'i.imgur.com'
    ],
    format: ['webp', 'avif'],
    quality: 80
  },

  site: {
    url: process.env.NUXT_SITE_URL || 'https://kord.ranzak.dev',
    name: 'ranzaKord',
    description: 'Premium music streaming.'
  },

  seo: {
    automaticTwitterTags: false
  },

  skewProtection: {
    enabled: false
  },

  unhead: {
    vite: {
      validate: false
    }
  },

  sitemap: {
    exclude: ['/api/**'],
    zeroRuntime: true
  },

  ogImage: {
    enabled: false
  },

  schemaOrg: {
    enabled: process.env.NUXT_SSR === 'true'
  },

  icon: {
    serverBundle: 'remote',
    clientBundle: {
      scan: true,
      sizeLimitKb: 2048,
      icons: [
        'ph:house-duotone',
        'ph:magnifying-glass-duotone',
        'ph:chart-bar-duotone',
        'ph:wifi-slash-duotone'
      ]
    }
  },

  css: ['@/assets/scss/main.scss'],

  components: [
    { path: '~/components/shared', prefix: 'App' },
    { path: '~/features', pattern: '**/components/**/*.vue', pathPrefix: false }
  ],

  imports: {
    dirs: ['composables', 'stores', 'features/*/composables', 'features/*/stores']
  },

  i18n: {
    defaultLocale: 'en',
    locales: [
      { code: 'en', name: 'English' },
      { code: 'hu', name: 'Magyar' }
    ],
    strategy: 'no_prefix'
  },

  typescript: {
    strict: true,
    typeCheck: true,
    tsConfig: {
      compilerOptions: {
        experimentalDecorators: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
        noImplicitReturns: true,
        noFallthroughCasesInSwitch: true,
        noUncheckedIndexedAccess: true,
        noImplicitOverride: true,
        allowUnreachableCode: false
      }
    }
  },

  vite: {
    optimizeDeps: {
      include: [
        'pinia-orm',
        'pinia-orm/decorators',
        '@tauri-apps/api/core',
        '@tauri-apps/api/event',
        '@tauri-apps/api/window',
        '@tauri-apps/plugin-process',
        '@tauri-apps/plugin-updater',
        '@tauri-apps/plugin-deep-link',
        '@tauri-apps/plugin-opener',
        '@tauri-apps/plugin-global-shortcut',
        ...(process.env.NUXT_SSR === 'true' ? ['@unhead/schema-org/vue'] : [])
      ]
    },
    clearScreen: false,
    envPrefix: ['VITE_', 'TAURI_'],
    server: {
      strictPort: true,
      ws: {
        protocol: 'ws',
        host:
          process.env.TAURI_DEV_HOST ||
          (os.networkInterfaces()
            ? Object.values(os.networkInterfaces())
                .flat()
                .find((i) => i?.family === 'IPv4' && !i?.internal)?.address
            : 'localhost') ||
          'localhost',
        port: 5183
      }
    }
  },

  hooks: {
    'vite:extendConfig'(config) {
      const viteConfig = config as {
        css?: Record<string, unknown>;
        dev?: { sourcemap?: boolean | { css?: boolean } };
      };
      if (viteConfig.css && 'devSourcemap' in viteConfig.css) {
        const devSourcemap = Boolean(viteConfig.css.devSourcemap);
        delete viteConfig.css.devSourcemap;
        viteConfig.dev ??= {};
        if (typeof viteConfig.dev.sourcemap !== 'object') {
          viteConfig.dev.sourcemap = { css: devSourcemap };
        } else {
          viteConfig.dev.sourcemap.css ??= devSourcemap;
        }
      }
    }
  }
});
