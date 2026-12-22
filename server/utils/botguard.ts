import { Innertube } from 'youtubei.js';

import type { WebPoMinter } from 'bgutils-js/webpo';

interface CachedMinter {
  minter: WebPoMinter;
  visitorData: string;
  createdAt: number;
}

let cachedMinter: CachedMinter | null = null;
let minterPromise: Promise<CachedMinter | null> | null = null;
let lastInitFailureAt = 0;
const MINTER_TTL_MS = 3 * 60 * 60 * 1000;
const MINTER_RETRY_COOLDOWN_MS = 60_000;

async function initMinter(): Promise<CachedMinter | null> {
  try {
    const [{ JSDOM }, { BotGuardClient }, { WebPoMinter }] = await Promise.all([
      import('jsdom'),
      import('bgutils-js/botguard'),
      import('bgutils-js/webpo')
    ]);
    const youtube = await Innertube.create({
      enable_session_cache: false,
      retrieve_player: false,
      generate_session_locally: true
    });

    const visitorData = youtube.session.context.client.visitorData;
    if (!visitorData) {
      return null;
    }

    const challengeResponse = await youtube.getAttestationChallenge('ENGAGEMENT_TYPE_UNBOUND');
    if (!challengeResponse.bg_challenge) {
      return null;
    }

    const bgChallenge = challengeResponse.bg_challenge;
    const dom = new JSDOM('<!doctype html><html><body></body></html>', {
      url: 'https://www.youtube.com/',
      referrer: 'https://www.youtube.com/'
    });

    const globalRecord = globalThis as Record<string, unknown>;
    const hadWindow = Reflect.has(globalThis, 'window');
    const hadDocument = Reflect.has(globalThis, 'document');
    const hadOrigin = Reflect.has(globalThis, 'origin');
    const hadNavigator = Reflect.has(globalThis, 'navigator');
    const globalChallengeKey = bgChallenge.global_name;
    const hadGlobalChallenge = Boolean(
      globalChallengeKey && Reflect.has(globalThis, globalChallengeKey)
    );

    const originalWindow = globalThis.window;
    const originalDocument = globalThis.document;
    const originalOrigin = globalThis.origin;
    const originalNavigator = globalRecord['navigator'];
    const originalGlobalChallenge = globalChallengeKey
      ? globalRecord[globalChallengeKey]
      : undefined;

    let minter: WebPoMinter | null = null;
    try {
      Object.assign(globalThis, {
        window: dom.window,
        document: dom.window.document,
        origin: dom.window.origin
      });

      if (!hadNavigator) {
        Object.defineProperty(globalThis, 'navigator', {
          value: dom.window.navigator,
          configurable: true,
          writable: true
        });
      }

      const interpreterUrl =
        bgChallenge.interpreter_url
          .private_do_not_access_or_else_trusted_resource_url_wrapped_value;
      const scriptText = await fetch(`https:${interpreterUrl}`, {
        signal: AbortSignal.timeout(10_000)
      }).then((r) => r.text());
      new Function(scriptText)();

      const botguardClient = await BotGuardClient.create({
        program: bgChallenge.program,
        globalName: bgChallenge.global_name,
        globalObject: globalThis
      });

      const webPoSignalOutput: unknown[] = [];
      const snapshotArgs = { webPoSignalOutput } as unknown as Parameters<
        typeof botguardClient.snapshot
      >[0];
      const botguardResponse = await botguardClient.snapshot(snapshotArgs);

      const waaPayload = ['requestKeyHere', botguardResponse];
      const waaRes = await fetch(
        'https://jnn-pa.googleapis.com/$rpc/google.internal.waa.v1.Waa/GenerateIT',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json+protobuf',
            'x-goog-api-key': 'AIzaSyDyT5W0Jh49F30Pqqtyfdf7pDLFKLJoAnw',
            'x-user-agent': 'grpc-web-javascript/0.1'
          },
          body: JSON.stringify(waaPayload),
          signal: AbortSignal.timeout(10_000)
        }
      );

      const waaJson = (await waaRes.json()) as [string, number, number, string];
      const [integrityToken] = waaJson;
      if (!integrityToken) {
        return null;
      }

      minter = await WebPoMinter.create(
        { integrityToken },
        webPoSignalOutput as unknown as Parameters<typeof WebPoMinter.create>[1]
      );
    } finally {
      if (hadWindow) {
        globalThis.window = originalWindow;
      } else {
        Reflect.deleteProperty(globalThis, 'window');
      }

      if (hadDocument) {
        globalThis.document = originalDocument;
      } else {
        Reflect.deleteProperty(globalThis, 'document');
      }

      if (hadOrigin) {
        globalThis.origin = originalOrigin;
      } else {
        Reflect.deleteProperty(globalThis, 'origin');
      }

      if (hadNavigator) {
        Object.defineProperty(globalThis, 'navigator', {
          value: originalNavigator,
          configurable: true,
          writable: true
        });
      } else {
        Reflect.deleteProperty(globalThis, 'navigator');
      }

      if (globalChallengeKey) {
        if (hadGlobalChallenge) {
          globalRecord[globalChallengeKey] = originalGlobalChallenge;
        } else {
          Reflect.deleteProperty(globalThis, globalChallengeKey);
        }
      }

      try {
        dom.window.close();
      } catch {
        void 0;
      }
    }

    if (!minter) {
      return null;
    }

    return {
      minter,
      visitorData,
      createdAt: Date.now()
    };
  } catch {
    return null;
  }
}

async function getOrRefreshMinter(): Promise<CachedMinter | null> {
  if (cachedMinter && Date.now() - cachedMinter.createdAt < MINTER_TTL_MS) {
    return cachedMinter;
  }

  if (minterPromise) {
    return minterPromise;
  }

  if (Date.now() - lastInitFailureAt < MINTER_RETRY_COOLDOWN_MS) {
    return cachedMinter;
  }

  minterPromise = initMinter()
    .then((result) => {
      if (result) {
        cachedMinter = result;
        lastInitFailureAt = 0;
        return result;
      }
      lastInitFailureAt = Date.now();
      return cachedMinter;
    })
    .finally(() => {
      minterPromise = null;
    });

  return minterPromise;
}

export async function mintPoTokenForVideo(
  videoId: string
): Promise<{ poToken: string; visitorData: string } | null> {
  const minterData = await getOrRefreshMinter();
  if (!minterData) {
    return null;
  }

  try {
    const poToken = await minterData.minter.mintAsWebsafeString(videoId);
    return {
      poToken,
      visitorData: minterData.visitorData
    };
  } catch {
    return null;
  }
}
