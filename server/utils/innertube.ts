import { Innertube, Log, UniversalCache, Platform } from 'youtubei.js';

import { SystemConfig } from '../models/SystemConfig';

import type { OAuth2Tokens } from 'youtubei.js';
import type { InnertubeCache } from '../types/innertube.types';

Log.setLevel(Log.Level.ERROR);

const MAX_MEMORY_CACHE_ITEMS = 100;

class SafeCache implements InnertubeCache {
  private memory = new Map<string, ArrayBuffer>();
  private diskCache: UniversalCache | null = null;
  public cache_dir: string;

  constructor() {
    try {
      this.diskCache = new UniversalCache(false);
      this.cache_dir = this.diskCache.cache_dir;
    } catch {
      this.diskCache = null;
      this.cache_dir = 'memory';
    }
  }

  private setMemory(key: string, value: ArrayBuffer): void {
    if (this.memory.has(key)) {
      this.memory.delete(key);
    } else if (this.memory.size >= MAX_MEMORY_CACHE_ITEMS) {
      const oldestKey = this.memory.keys().next().value;
      if (oldestKey !== undefined) {
        this.memory.delete(oldestKey);
      }
    }
    this.memory.set(key, value);
  }

  async get(key: string): Promise<ArrayBuffer | undefined> {
    if (this.diskCache) {
      try {
        const diskVal = await this.diskCache.get(key);
        if (diskVal !== undefined) return diskVal;
      } catch {
        void 0;
      }
    }
    const cached = this.memory.get(key);
    if (cached !== undefined) {
      this.memory.delete(key);
      this.memory.set(key, cached);
    }
    return cached;
  }

  async set(key: string, value: ArrayBuffer): Promise<void> {
    if (this.diskCache) {
      try {
        await this.diskCache.set(key, value);
        return;
      } catch {
        void 0;
      }
    }
    this.setMemory(key, value);
  }

  async remove(key: string): Promise<void> {
    this.memory.delete(key);
    if (this.diskCache) {
      try {
        await this.diskCache.remove(key);
      } catch {
        void 0;
      }
    }
  }
}

function evaluateScript(
  data: Parameters<typeof Platform.shim.eval>[0],
  _env: Parameters<typeof Platform.shim.eval>[1]
): ReturnType<typeof Platform.shim.eval> {
  return new Function(data.output)() as ReturnType<typeof Platform.shim.eval>;
}

Platform.shim.eval = evaluateScript;

let anonymousInstance: Innertube | null = null;
let authenticatedInstance: Innertube | null = null;
let cleanInstance: Innertube | null = null;
let poInstance: Innertube | null = null;
let poVisitorData: string | undefined = undefined;
let cleanPromise: Promise<Innertube> | null = null;
let poPromise: Promise<Innertube> | null = null;
let authPromise: Promise<Innertube> | null = null;
let anonPromise: Promise<Innertube> | null = null;
let lastAuthCheck = 0;
let lastAnonCheck = 0;
let lastCachedCookies: string | undefined = undefined;
const AUTH_CACHE_TTL = 30 * 60_000;
const ANON_CACHE_TTL = 15 * 60_000;

async function getStoredCookies(): Promise<string | undefined> {
  try {
    const cookieRecord = await SystemConfig.findOne({ key: 'youtube_cookies' }).lean();
    if (cookieRecord && cookieRecord.value) {
      return String(cookieRecord.value).trim();
    }
  } catch {
    void 0;
  }
  return process.env.NUXT_YOUTUBE_COOKIES || process.env.YOUTUBE_COOKIES;
}

interface StoredPoData {
  poToken?: string;
  visitorData?: string;
}

function isValidPoToken(token?: string): boolean {
  if (!token || typeof token !== 'string') return false;
  const trimmed = token.trim();
  if (trimmed.length < 8) return false;
  if (trimmed.startsWith('{') || trimmed.endsWith('}')) return false;
  if (trimmed.length % 4 === 1) return false;
  return /^[A-Za-z0-9+/=_-]+$/.test(trimmed);
}

function isValidVisitorData(data?: string): boolean {
  if (!data || typeof data !== 'string') return false;
  const trimmed = data.trim();
  if (trimmed.length < 10) return false;
  if (trimmed.includes('"') || trimmed.includes('{') || trimmed.includes('}')) return false;
  return /^[A-Za-z0-9+/=%_-]+$/.test(trimmed);
}

async function getStoredPoData(): Promise<StoredPoData> {
  let poToken: string | undefined;
  let visitorData: string | undefined;

  try {
    const records = await SystemConfig.find({
      key: { $in: ['youtube_po_token', 'youtube_visitor_data'] }
    }).lean();
    for (const record of records) {
      if (record.key === 'youtube_po_token' && record.value) {
        poToken = String(record.value).trim();
      } else if (record.key === 'youtube_visitor_data' && record.value) {
        visitorData = String(record.value).trim();
      }
    }
  } catch {
    void 0;
  }

  poToken = poToken || process.env.NUXT_YOUTUBE_PO_TOKEN || process.env.YOUTUBE_PO_TOKEN;
  visitorData =
    visitorData || process.env.NUXT_YOUTUBE_VISITOR_DATA || process.env.YOUTUBE_VISITOR_DATA;

  if (!isValidPoToken(poToken)) {
    poToken = undefined;
  }
  if (!isValidVisitorData(visitorData)) {
    visitorData = undefined;
  }

  return { poToken, visitorData };
}

export function resetAnonymousInnertube(): void {
  anonymousInstance = null;
  cleanInstance = null;
  poInstance = null;
  poVisitorData = undefined;
  cleanPromise = null;
  poPromise = null;
  anonPromise = null;
  lastAnonCheck = 0;
  lastCachedCookies = undefined;
}

export async function createPoInnertube(visitorData: string, poToken?: string): Promise<Innertube> {
  Platform.shim.eval = evaluateScript;

  if (poInstance && poVisitorData === visitorData) {
    return poInstance;
  }
  if (poPromise && poVisitorData === visitorData) {
    return poPromise;
  }

  poVisitorData = visitorData;
  poPromise = (async () => {
    try {
      poInstance = await Innertube.create({
        cache: new SafeCache(),
        retrieve_player: true,
        lang: 'en',
        visitor_data: visitorData,
        po_token: poToken,
        generate_session_locally: true
      });
    } catch {
      poInstance = await Innertube.create({
        cache: new SafeCache(),
        retrieve_player: false,
        lang: 'en',
        visitor_data: visitorData,
        po_token: poToken,
        generate_session_locally: true
      });
    }
    return poInstance;
  })().finally(() => {
    poPromise = null;
  });

  return poPromise;
}

export function renewCleanInnertube(stale: Innertube): Promise<Innertube> {
  if (cleanInstance === stale) cleanInstance = null;
  return createInnertube(false, false);
}

const resetListeners = new Set<() => void>();

export function onInnertubeReset(listener: () => void): void {
  resetListeners.add(listener);
}

export function resetAuthenticatedInnertube(): void {
  authenticatedInstance = null;
  authPromise = null;
  lastAuthCheck = 0;
}

export function resetAllInnertube(): void {
  resetAnonymousInnertube();
  resetAuthenticatedInnertube();
  for (const listener of resetListeners) {
    listener();
  }
}

export async function createInnertube(withAuth = false, withCookie = true): Promise<Innertube> {
  Platform.shim.eval = evaluateScript;

  if (!withAuth && !withCookie) {
    if (cleanInstance) {
      return cleanInstance;
    }
    if (cleanPromise) {
      return cleanPromise;
    }
    cleanPromise = (async () => {
      try {
        cleanInstance = await Innertube.create({
          cache: new SafeCache(),
          enable_session_cache: false,
          retrieve_player: true,
          lang: 'en'
        });
      } catch {
        cleanInstance = await Innertube.create({
          cache: new SafeCache(),
          enable_session_cache: false,
          retrieve_player: false,
          lang: 'en'
        });
      }
      return cleanInstance;
    })().finally(() => {
      cleanPromise = null;
    });
    return cleanPromise;
  }

  if (withAuth) {
    if (authenticatedInstance && Date.now() - lastAuthCheck < AUTH_CACHE_TTL) {
      return authenticatedInstance;
    }
    if (authPromise) {
      return authPromise;
    }

    authPromise = (async () => {
      try {
        lastAuthCheck = Date.now();

        let oauthTokens: OAuth2Tokens | null = null;
        try {
          const oauthRecord = await SystemConfig.findOne({ key: 'youtube_oauth' }).lean();
          if (oauthRecord && oauthRecord.value) {
            oauthTokens = oauthRecord.value as OAuth2Tokens;
          }
        } catch {
          oauthTokens = null;
        }

        if (!oauthTokens) {
          const envOAuth = process.env.NUXT_YOUTUBE_OAUTH || process.env.YOUTUBE_OAUTH;
          if (envOAuth) {
            try {
              oauthTokens = JSON.parse(envOAuth) as OAuth2Tokens;
            } catch {
              oauthTokens = null;
            }
          }
        }

        const [cookies, { poToken, visitorData }] = await Promise.all([
          getStoredCookies(),
          getStoredPoData()
        ]);
        const hasPo = Boolean(poToken && visitorData);

        if (oauthTokens) {
          try {
            const oauthInstance = await Innertube.create({
              cache: new SafeCache(),
              retrieve_player: true
            });

            oauthInstance.session.on('update-credentials', async ({ credentials }) => {
              try {
                await SystemConfig.findOneAndUpdate(
                  { key: 'youtube_oauth' },
                  { value: credentials },
                  { upsert: true }
                );
              } catch {
                void 0;
              }
            });

            oauthInstance.session.on('auth-error', () => {
              authenticatedInstance = null;
            });

            await oauthInstance.session.signIn(oauthTokens);
            authenticatedInstance = oauthInstance;
          } catch {
            authenticatedInstance = null;
          }
        }

        if (!authenticatedInstance) {
          try {
            authenticatedInstance = await Innertube.create({
              cache: new SafeCache(),
              retrieve_player: true,
              cookie: cookies,
              po_token: hasPo ? poToken : undefined,
              visitor_data: hasPo ? visitorData : undefined,
              generate_session_locally: hasPo
            });
          } catch {
            authenticatedInstance = await Innertube.create({
              cache: new SafeCache(),
              retrieve_player: true
            });
          }
        }
      } catch {
        authenticatedInstance = null;
      }

      if (!authenticatedInstance) {
        throw new Error('Failed to create authenticated Innertube instance.');
      }
      return authenticatedInstance;
    })().finally(() => {
      authPromise = null;
    });

    return authPromise;
  }

  if (anonymousInstance && Date.now() - lastAnonCheck < ANON_CACHE_TTL) {
    return anonymousInstance;
  }

  if (anonPromise) {
    return anonPromise;
  }

  anonPromise = (async () => {
    const cookies = await getStoredCookies();
    const cookiesChanged = cookies !== lastCachedCookies;

    if (anonymousInstance && !cookiesChanged) {
      lastAnonCheck = Date.now();
      return anonymousInstance;
    }

    lastAnonCheck = Date.now();
    lastCachedCookies = cookies;

    const { poToken, visitorData } = await getStoredPoData();
    const hasPo = Boolean(poToken && visitorData);

    try {
      anonymousInstance = await Innertube.create({
        cache: new SafeCache(),
        retrieve_player: true,
        lang: 'en',
        cookie: cookies,
        po_token: hasPo ? poToken : undefined,
        visitor_data: hasPo ? visitorData : undefined,
        generate_session_locally: hasPo
      });
    } catch {
      anonymousInstance = await Innertube.create({
        cache: new SafeCache(),
        retrieve_player: true,
        lang: 'en'
      });
    }

    if (!anonymousInstance) {
      throw new Error('Failed to create anonymous Innertube instance.');
    }

    return anonymousInstance;
  })().finally(() => {
    anonPromise = null;
  });

  return anonPromise;
}
