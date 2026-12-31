import { Constants } from 'youtubei.js';

import { StreamSpeedStat } from '../models/StreamSpeedStat';
import { mintPoTokenForVideo } from '../utils/botguard';
import { createChunkCache, getChunkBlock } from '../utils/chunkCache';
import {
  createInnertube,
  createPoInnertube,
  onInnertubeReset,
  renewCleanInnertube,
  resetAuthenticatedInnertube
} from '../utils/innertube';
import { raceStaggered } from '../utils/staggeredRace';
import {
  isClientPaused,
  isLastingRefusal,
  isRefusedLink,
  reportClientError
} from '../utils/streamClientHealth';
import { rankStreamClients } from '../utils/streamClientRanking';
import { getProbeRanges, isSameStreamFile, preferStreamFile } from '../utils/streamFile';

import type { StaggerOptions, StreamFile } from '../types/stream.server.types';
import type { H3Event } from 'h3';
import type { Innertube } from 'youtubei.js';

type ClientType =
  | 'ANDROID'
  | 'ANDROID_VR'
  | 'VISIONOS'
  | 'MWEB'
  | 'IOS'
  | 'YTMUSIC'
  | 'WEB'
  | 'TV'
  | 'TV_SIMPLY'
  | 'TV_EMBEDDED'
  | 'WEB_CREATOR';

interface CachedStream {
  url: string;
  client: ClientType;
  contentLength?: number;
  mimeType?: string;
  height?: number;
  hasVideo?: boolean;
  itag?: number;
  isDrc?: boolean;
  expiresAt: number;
}

interface CandidateSpec {
  client: ClientType;
  useAuth: boolean;
}

interface DecipherResult {
  url?: string;
  error?: string;
}

interface StreamFetchResult {
  res: Response | null;
  buffer?: Uint8Array;
  contentType?: string;
  contentRange?: string | null;
  totalContentLength?: number;
  statusCode?: number;
  abortController?: AbortController;
  statusText?: string;
  isFatalError?: boolean;
  isRangeNotSatisfiable?: boolean;
}

interface ByteRange {
  start: number;
  end: number;
}

interface CandidateFormat {
  url?: string;
  mime_type?: string;
  content_length?: number;
  has_video?: boolean;
  has_audio?: boolean;
  height?: number;
  itag?: number;
  bitrate?: number;
  average_bitrate?: number;
  is_drc?: boolean;
  decipher?: (player: unknown) => Promise<string>;
}

const streamCache = new Map<string, CachedStream>();
const inFlightDiscovery = new Map<string, Promise<CachedStream | null>>();
const recentHitLogTimestamps = new Map<string, number>();
const failedDiscoveries = new Map<
  string,
  { until: number; message: string; debugInfo: Record<string, string> }
>();
const FAILED_DISCOVERY_TTL_MS = 15_000;
const LASTING_REFUSAL_TTL_MS = 10 * 60 * 1000;
const MAX_FAILED_DISCOVERY_ENTRIES = 200;

onInnertubeReset(() => {
  streamCache.clear();
  recentHitLogTimestamps.clear();
  failedDiscoveries.clear();
});
const MAX_STREAM_CACHE_ENTRIES = 1500;
const STREAM_CACHE_TTL = 2 * 60 * 60 * 1000;
const HIT_LOG_DEDUPE_MS = 15_000;
const CHUNK_SIZE = 1024 * 1024;
const SMALL_CHUNK_SIZE = 512 * 1024;
const SMALL_CHUNK_CLIENTS = new Set<string>(['IOS', 'ANDROID_VR']);
const CLIENT_TIMEOUT_MS = 5000;
const CLIENT_STAGGER: StaggerOptions = { initialCount: 1, batchSize: 2, delayMs: 1500 };
const MAX_CHUNK_CACHE_BYTES = 64 * 1024 * 1024;
const audioChunks = createChunkCache<StreamFetchResult>(MAX_CHUNK_CACHE_BYTES);
const MAX_VISITOR_ATTEMPTS = 3;
const MAX_PROBE_FAILURES = 2;
const STREAM_CONNECT_TIMEOUT_MS = 6000;
const STREAM_BODY_TIMEOUT_MS = 15_000;

function getCachedStreamEntry(key: string): CachedStream | undefined {
  const entry = streamCache.get(key);
  if (!entry) return undefined;
  if (Date.now() >= entry.expiresAt) {
    streamCache.delete(key);
    return undefined;
  }
  streamCache.delete(key);
  streamCache.set(key, entry);
  return entry;
}

function setCachedStreamEntry(key: string, entry: CachedStream): void {
  if (streamCache.has(key)) {
    streamCache.delete(key);
  } else if (streamCache.size >= MAX_STREAM_CACHE_ENTRIES) {
    const now = Date.now();
    for (const [k, v] of streamCache.entries()) {
      if (now >= v.expiresAt) {
        streamCache.delete(k);
      }
    }
    if (streamCache.size >= MAX_STREAM_CACHE_ENTRIES) {
      const oldestKey = streamCache.keys().next().value;
      if (oldestKey !== undefined) {
        streamCache.delete(oldestKey);
      }
    }
  }
  streamCache.set(key, entry);
}

function isPlayableFormat(format: CandidateFormat): boolean {
  const raw = format as unknown as { signature_cipher?: string; cipher?: string };
  return Boolean(format.url || raw.signature_cipher || raw.cipher);
}

function parseByteRange(clientRange: string | undefined): ByteRange {
  if (!clientRange) {
    return { start: 0, end: CHUNK_SIZE - 1 };
  }
  const match = /^bytes=(\d+)-(\d+)?$/i.exec(clientRange.trim());
  if (!match || !match[1]) {
    return { start: 0, end: CHUNK_SIZE - 1 };
  }
  const start = Number.parseInt(match[1], 10);
  if (Number.isNaN(start)) {
    return { start: 0, end: CHUNK_SIZE - 1 };
  }
  if (match[2]) {
    const end = Number.parseInt(match[2], 10);
    if (!Number.isNaN(end) && end >= start) {
      if (end - start + 1 > CHUNK_SIZE) {
        return { start, end: start + CHUNK_SIZE - 1 };
      }
      return { start, end };
    }
  }
  return { start, end: start + CHUNK_SIZE - 1 };
}

function getChunkSize(client?: string): number {
  return client && SMALL_CHUNK_CLIENTS.has(client) ? SMALL_CHUNK_SIZE : CHUNK_SIZE;
}

function getValidRange(
  range: ByteRange,
  contentLength?: number,
  client?: string
): ByteRange | null {
  let { start, end } = range;
  end = Math.min(end, start + getChunkSize(client) - 1);
  if (contentLength && contentLength > 0) {
    if (start >= contentLength) {
      return null;
    }
    end = Math.min(end, contentLength - 1);
    start = Math.min(start, end);
    return { start, end };
  }
  return { start, end };
}

function sendRangeNotSatisfiable(
  event: H3Event,
  contentLength?: number,
  mimeType?: string
): unknown {
  setResponseStatus(event, 416);
  setResponseHeaders(event, {
    'content-type': mimeType || 'audio/mp4',
    'content-range': `bytes */${contentLength || '*'}`,
    'content-length': 0,
    'accept-ranges': 'bytes',
    'access-control-allow-origin': '*',
    'access-control-expose-headers': 'Content-Range, Content-Length, Accept-Ranges'
  });
  return send(event, new Uint8Array(0));
}

const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const ANDROID_USER_AGENT = 'com.google.android.youtube/19.09.37 (Linux; U; Android 11) gzip';

const IOS_USER_AGENT = 'com.google.ios.youtube/19.09.3 (iPhone16,2; U; CPU iOS 17_4 like Mac OS X)';

const CLIENT_USER_AGENTS: Partial<Record<ClientType, string>> = {
  ANDROID: ANDROID_USER_AGENT,
  ANDROID_VR: Constants.CLIENTS.ANDROID_VR.USER_AGENT,
  IOS: IOS_USER_AGENT,
  VISIONOS: Constants.CLIENTS.VISIONOS.USER_AGENT
};

async function fetchYouTubeStream(
  url: string,
  client: ClientType,
  range: ByteRange,
  externalSignal?: AbortSignal,
  bufferBody = false
): Promise<StreamFetchResult> {
  if (externalSignal?.aborted) {
    return { res: null, statusText: 'Aborted' };
  }

  const rangeHeader = `bytes=${range.start}-${range.end}`;

  const headers: Record<string, string> = {
    'User-Agent': CLIENT_USER_AGENTS[client] ?? DEFAULT_USER_AGENT,
    Accept: '*/*',
    'Accept-Encoding': 'identity',
    Range: rangeHeader
  };

  if (client === 'YTMUSIC') {
    headers['Origin'] = 'https://music.youtube.com';
    headers['Referer'] = 'https://music.youtube.com/';
  } else if (
    client === 'MWEB' ||
    client === 'WEB' ||
    client === 'WEB_CREATOR' ||
    client === 'TV_EMBEDDED'
  ) {
    headers['Origin'] = 'https://www.youtube.com';
    headers['Referer'] = 'https://www.youtube.com/';
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    if (externalSignal?.aborted) {
      return { res: null, statusText: 'Aborted' };
    }

    const upstreamController = new AbortController();
    const onExternalAbort = (): void => {
      upstreamController.abort();
    };
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

    const connectTimer = setTimeout(() => {
      upstreamController.abort(new Error('Stream connect timeout'));
    }, STREAM_CONNECT_TIMEOUT_MS);

    try {
      const res = await fetch(url, {
        method: 'GET',
        headers,
        signal: upstreamController.signal
      });
      clearTimeout(connectTimer);

      if (res.status === 200 || res.status === 206) {
        if (!bufferBody) {
          if (externalSignal) {
            externalSignal.removeEventListener('abort', onExternalAbort);
          }
          return { res, abortController: upstreamController };
        }

        const bodyTimer = setTimeout(() => {
          upstreamController.abort(new Error('Stream body read timeout'));
        }, STREAM_BODY_TIMEOUT_MS);

        try {
          const arrayBuf = await res.arrayBuffer();
          clearTimeout(bodyTimer);
          externalSignal?.removeEventListener('abort', onExternalAbort);

          const rawLenHeader = res.headers.get('content-length');
          const headerLen = rawLenHeader ? Number.parseInt(rawLenHeader, 10) : Number.NaN;
          if (!Number.isNaN(headerLen) && headerLen > 0 && arrayBuf.byteLength < headerLen) {
            if (attempt === 1) {
              return {
                res: null,
                statusText: `Truncated upstream chunk (${arrayBuf.byteLength}/${headerLen})`,
                isFatalError: true
              };
            }
            continue;
          }

          if (arrayBuf.byteLength === 0) {
            if (attempt === 1) {
              return {
                res: null,
                statusText: 'Empty upstream chunk',
                isFatalError: true
              };
            }
            continue;
          }

          let parsedTotal: number | undefined;
          const upstreamRange = res.headers.get('content-range');
          if (upstreamRange) {
            const match = /\/(\d+)$/.exec(upstreamRange);
            if (match?.[1]) {
              const total = Number.parseInt(match[1], 10);
              if (!Number.isNaN(total) && total > 0) {
                parsedTotal = total;
              }
            }
          }

          let payload = new Uint8Array(arrayBuf);
          if (res.status === 200 && !upstreamRange) {
            parsedTotal = payload.byteLength;
            payload = payload.subarray(range.start, Math.min(range.end + 1, payload.byteLength));
            if (payload.byteLength === 0) {
              return {
                res: null,
                statusText: 'Range Not Satisfiable',
                isRangeNotSatisfiable: true
              };
            }
          }

          return {
            res,
            buffer: payload,
            contentType: res.headers.get('content-type') || 'audio/mp4',
            contentRange: upstreamRange,
            totalContentLength: parsedTotal,
            statusCode: res.status
          };
        } catch (readErr) {
          clearTimeout(bodyTimer);
          externalSignal?.removeEventListener('abort', onExternalAbort);
          if (externalSignal?.aborted) {
            return { res: null, statusText: 'Aborted' };
          }
          if (attempt === 1) {
            return {
              res: null,
              statusText: readErr instanceof Error ? readErr.message : String(readErr),
              isFatalError: true
            };
          }
          continue;
        }
      }

      externalSignal?.removeEventListener('abort', onExternalAbort);
      if (res.status === 416) {
        res.body?.cancel().catch(() => {});
        return { res: null, statusText: 'Range Not Satisfiable', isRangeNotSatisfiable: true };
      }
      if (res.status === 403 || res.status === 410) {
        const statusText = `HTTP ${res.status} ${res.statusText}`;
        res.body?.cancel().catch(() => {});
        return { res: null, statusText, isFatalError: true };
      }
      res.body?.cancel().catch(() => {});
    } catch (err) {
      clearTimeout(connectTimer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
      if (externalSignal?.aborted) {
        return { res: null, statusText: 'Aborted' };
      }
      if (attempt === 1) {
        return { res: null, statusText: err instanceof Error ? err.message : String(err) };
      }
    }
  }

  return { res: null, statusText: 'Upstream fetch failed after retries' };
}

async function fetchStreamChunk(
  cacheKey: string,
  stream: CachedStream,
  range: ByteRange,
  signal: AbortSignal
): Promise<StreamFetchResult> {
  if (stream.hasVideo || !stream.contentLength) {
    return fetchYouTubeStream(stream.url, stream.client, range, signal, true);
  }

  const block = getChunkBlock(range.start, getChunkSize(stream.client), stream.contentLength);
  const key = [cacheKey, stream.itag, stream.contentLength, block.start, block.end].join('|');
  const result = await audioChunks.get(key, () =>
    fetchYouTubeStream(stream.url, stream.client, block, undefined, true)
  );
  if (signal.aborted) return { res: null, statusText: 'Aborted' };
  if (!result.buffer) return result;
  return {
    ...result,
    contentRange: undefined,
    buffer: result.buffer.subarray(range.start - block.start, range.end - block.start + 1)
  };
}

function sendBufferedChunk(
  event: H3Event,
  result: StreamFetchResult,
  range: ByteRange,
  contentLength?: number,
  cachedEntry?: CachedStream
): unknown {
  const chunk = result.buffer;
  if (!chunk) {
    return send(event, new Uint8Array(0));
  }

  setResponseStatus(event, 206);
  setResponseHeaders(event, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Range, Accept, Origin, Content-Type',
    'Access-Control-Expose-Headers':
      'Content-Range, Content-Length, Accept-Ranges, X-Selected-Client, X-Selected-Itag, X-Selected-Drc',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    Vary: 'Range',
    'Accept-Ranges': 'bytes',
    'Content-Type': result.contentType || cachedEntry?.mimeType || 'audio/mp4'
  });

  if (cachedEntry) {
    setResponseHeader(event, 'X-Selected-Client', cachedEntry.client);
    if (cachedEntry.itag !== undefined) {
      setResponseHeader(event, 'X-Selected-Itag', String(cachedEntry.itag));
    }
    setResponseHeader(event, 'X-Selected-Drc', cachedEntry.isDrc ? '1' : '0');
  }

  const finalTotal = result.totalContentLength || contentLength;
  if (finalTotal && cachedEntry) {
    cachedEntry.contentLength = finalTotal;
  }

  const effectiveEnd = range.start + chunk.byteLength - 1;
  const totalStr = finalTotal ? String(finalTotal) : '*';
  const contentRange = result.contentRange || `bytes ${range.start}-${effectiveEnd}/${totalStr}`;
  setResponseHeader(event, 'content-range', contentRange);
  setResponseHeader(event, 'content-length', chunk.byteLength);

  return send(event, chunk);
}

async function fetchBasicInfoWithTimeout(
  innertube: Innertube,
  videoId: string,
  client: ClientType,
  timeoutMs: number,
  poToken?: string,
  signal?: AbortSignal
) {
  if (signal?.aborted) {
    throw new Error(`Aborted stream info fetch for client ${client}`);
  }

  let timer: NodeJS.Timeout | undefined;
  let onAbort: (() => void) | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Timeout fetching stream info for client ${client}`));
    }, timeoutMs);
    if (signal) {
      onAbort = () => {
        reject(new Error(`Aborted stream info fetch for client ${client}`));
      };
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });

  try {
    const options: { client: ClientType; po_token?: string } = { client };
    if (poToken) {
      options.po_token = poToken;
    }
    return await Promise.race([innertube.getBasicInfo(videoId, options), timeoutPromise]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
    if (signal && onAbort) {
      signal.removeEventListener('abort', onAbort);
    }
  }
}

async function extractCandidateUrl(
  format: CandidateFormat,
  primaryPlayer: unknown,
  fallbackPlayer?: unknown
): Promise<DecipherResult> {
  const raw = format as unknown as { signature_cipher?: string; cipher?: string };
  if (typeof format.decipher === 'function' && (raw.signature_cipher || raw.cipher)) {
    let decipherErr: string | undefined;
    try {
      const result = await format.decipher(primaryPlayer);
      if (result && result.length > 0) return { url: result };
    } catch (err) {
      decipherErr = err instanceof Error ? err.message : String(err);
    }
    if (fallbackPlayer && fallbackPlayer !== primaryPlayer) {
      try {
        const result = await format.decipher(fallbackPlayer);
        if (result && result.length > 0) return { url: result };
      } catch (err) {
        decipherErr = err instanceof Error ? err.message : String(err);
      }
    }
    return { error: decipherErr || 'Deciphering produced empty URL' };
  }
  return { url: format.url };
}

function parseCacheExpiry(streamUrl: string): number {
  try {
    const expireParam = new URL(streamUrl).searchParams.get('expire');
    if (expireParam) {
      const expMs = Number(expireParam) * 1000;
      if (!Number.isNaN(expMs) && expMs > Date.now()) {
        return Math.min(Date.now() + STREAM_CACHE_TTL, expMs - 60_000);
      }
    }
  } catch {
    void 0;
  }
  return Date.now() + STREAM_CACHE_TTL;
}

interface DiscoveryCandidateResult {
  cached: CachedStream;
  client: ClientType;
  durationMs: number;
  isDeciphered: boolean;
  isDrc: boolean;
  formatsCount: number;
}

function recordStreamStat(
  event: H3Event,
  stat: {
    videoId: string;
    client: string;
    durationMs: number;
    status: 'hit' | 'resolved' | 'failed';
    isDeciphered: boolean;
    formatsCount: number;
    contentLength?: number;
    errorMessage?: string;
  }
): void {
  try {
    if (import.meta.dev) return;
    const host = (getRequestHeader(event, 'host') || '').toLowerCase();
    if (host.includes('localhost') || host.includes('127.0.0.1')) {
      return;
    }
    StreamSpeedStat.create(stat).catch(() => {});
  } catch {
    void 0;
  }
}

async function findProbeError(
  url: string,
  client: ClientType,
  contentLength?: number,
  signal?: AbortSignal
): Promise<string | null> {
  const results = await Promise.all(
    getProbeRanges(getChunkSize(client), contentLength).map(async (range) => {
      const { res, abortController, statusText } = await fetchYouTubeStream(
        url,
        client,
        range,
        signal
      );
      if (!res)
        return `Stream fetch failed at byte ${range.start}: ${statusText || 'unknown error'}`;
      res.body?.cancel().catch(() => {});
      abortController?.abort();
      return null;
    })
  );
  return results.find((error) => error !== null) ?? null;
}

async function resolveCandidate(
  candidate: CandidateSpec,
  vid: string,
  streamType: string,
  targetInnertube: Innertube,
  fallbackPlayer?: unknown,
  poToken?: string,
  signal?: AbortSignal,
  preferredFile?: StreamFile
): Promise<DiscoveryCandidateResult> {
  const startTime = Date.now();
  const info = await fetchBasicInfoWithTimeout(
    targetInnertube,
    vid,
    candidate.client,
    CLIENT_TIMEOUT_MS,
    poToken,
    signal
  );

  if (signal?.aborted) {
    throw new Error('Candidate cancelled');
  }

  const formats = [
    ...(info.streaming_data?.formats || []),
    ...(info.streaming_data?.adaptive_formats || [])
  ] as CandidateFormat[];

  const candidateFormats: CandidateFormat[] = [];
  if (streamType === 'video') {
    const videoFormats = formats.filter((f) => f.has_video && isPlayableFormat(f));
    videoFormats.sort((a, b) => {
      const hA = a.height || 0;
      const hB = b.height || 0;
      const isMp4A = (a.mime_type || '').includes('mp4') ? 1 : 0;
      const isMp4B = (b.mime_type || '').includes('mp4') ? 1 : 0;
      const isAvc1A = (a.mime_type || '').includes('avc1') ? 1 : 0;
      const isAvc1B = (b.mime_type || '').includes('avc1') ? 1 : 0;
      const brA = a.bitrate || a.average_bitrate || 0;
      const brB = b.bitrate || b.average_bitrate || 0;

      const getScore = (h: number, isMp4: number, isAvc1: number, br: number): number => {
        let base = h;
        if (h === 1440) {
          base = 3500;
        } else if (h === 1080) {
          base = 3200;
        } else if (h > 1440) {
          base = 3000;
        } else if (h === 720) {
          base = 2000;
        }
        const bitrateBonus = Math.min(br / 100_000, 40);
        return base + isMp4 * 50 + isAvc1 * 100 + bitrateBonus;
      };

      return getScore(hB, isMp4B, isAvc1B, brB) - getScore(hA, isMp4A, isAvc1A, brA);
    });
    candidateFormats.push(...videoFormats);
  } else {
    const getAudioScore = (f: CandidateFormat): number => {
      const itag = f.itag;
      const bitrate = f.bitrate || f.average_bitrate || 0;
      const drcPenalty = f.is_drc ? -5_000_000 : 0;
      if (itag === 774) return 4_500_000 + bitrate + drcPenalty;
      if (itag === 141) return 4_000_000 + bitrate + drcPenalty;
      if (itag === 251) return 3_000_000 + bitrate + drcPenalty;
      if (itag === 140) return 2_000_000 + bitrate + drcPenalty;
      if (itag === 250) return 1_000_000 + bitrate + drcPenalty;
      if (itag === 249) return 500_000 + bitrate + drcPenalty;
      if (itag === 139) return 10 + drcPenalty;
      return bitrate + drcPenalty;
    };
    const audioOnly = formats.filter((f) => f.has_audio && !f.has_video && isPlayableFormat(f));
    const audioCombined = formats.filter((f) => f.has_audio && f.has_video && isPlayableFormat(f));
    audioOnly.sort((a, b) => getAudioScore(b) - getAudioScore(a));
    audioCombined.sort((a, b) => getAudioScore(b) - getAudioScore(a));
    candidateFormats.push(...audioOnly, ...audioCombined);
  }

  if (candidateFormats.length === 0) {
    const status = info.playability_status?.status || 'UNKNOWN';
    const reason = info.playability_status?.reason || 'No reason provided';
    throw new Error(`No ${streamType} format found. Status: ${status}. Reason: ${reason}.`);
  }

  let lastCandidateError = 'No valid playable format';
  let isDecipheredUsed = false;
  let probeFailures = 0;

  const orderedFormats = preferStreamFile(candidateFormats, preferredFile, (format) => ({
    itag: format.itag,
    contentLength: format.content_length
  }));

  for (const format of orderedFormats) {
    if (signal?.aborted) {
      throw new Error('Candidate cancelled');
    }
    if (probeFailures > MAX_PROBE_FAILURES) break;
    const isMuxed = format.has_audio && format.has_video;
    if (probeFailures === MAX_PROBE_FAILURES && !isMuxed) continue;

    const raw = format as unknown as { signature_cipher?: string; cipher?: string };
    if (raw.signature_cipher || raw.cipher) {
      isDecipheredUsed = true;
    }

    const decipherResult = await extractCandidateUrl(
      format,
      targetInnertube.session.player,
      fallbackPlayer
    );

    if (signal?.aborted) {
      throw new Error('Candidate cancelled');
    }

    const candidateUrl = decipherResult.url;
    if (!candidateUrl) {
      lastCandidateError = decipherResult.error || 'Failed to extract stream URL';
      continue;
    }

    const probeError = await findProbeError(
      candidateUrl,
      candidate.client,
      format.content_length,
      signal
    );
    if (probeError) {
      lastCandidateError = probeError;
      probeFailures++;
      continue;
    }

    return {
      cached: {
        url: candidateUrl,
        client: candidate.client,
        contentLength: format.content_length,
        mimeType: format.mime_type,
        height: format.height,
        hasVideo: Boolean(format.has_video),
        itag: format.itag,
        isDrc: Boolean(format.is_drc),
        expiresAt: parseCacheExpiry(candidateUrl)
      },
      client: candidate.client,
      durationMs: Date.now() - startTime,
      isDeciphered: isDecipheredUsed,
      isDrc: Boolean(format.is_drc),
      formatsCount: formats.length
    };
  }

  throw new Error(lastCandidateError);
}

async function discoverStream(
  event: H3Event,
  vid: string,
  streamType: string,
  debugInfo: Record<string, string>,
  excludedClients?: Set<ClientType>,
  preferredFile?: StreamFile
): Promise<CachedStream | null> {
  const [innertube, webInnertube, cleanInnertube] = await Promise.all([
    createInnertube(true),
    createInnertube(false, true),
    createInnertube(false, false)
  ]);
  const isTvOAuth = Boolean(innertube.session.logged_in && innertube.session.oauth?.oauth2_tokens);

  const rawSpecs: CandidateSpec[] =
    streamType === 'video'
      ? [
          { client: 'VISIONOS', useAuth: false },
          { client: 'IOS', useAuth: false },
          { client: 'ANDROID', useAuth: false },
          { client: 'YTMUSIC', useAuth: false },
          { client: 'MWEB', useAuth: false },
          { client: 'WEB', useAuth: false },
          { client: 'TV_SIMPLY' as ClientType, useAuth: false },
          { client: 'TV_EMBEDDED', useAuth: false },
          { client: 'WEB_CREATOR', useAuth: false },
          { client: 'ANDROID_VR', useAuth: false },
          ...(isTvOAuth ? [{ client: 'TV' as ClientType, useAuth: true }] : [])
        ]
      : [
          { client: 'VISIONOS', useAuth: false },
          { client: 'IOS', useAuth: false },
          { client: 'ANDROID', useAuth: false },
          { client: 'MWEB', useAuth: false },
          { client: 'YTMUSIC', useAuth: false },
          { client: 'WEB', useAuth: false },
          { client: 'TV_SIMPLY' as ClientType, useAuth: false },
          { client: 'TV_EMBEDDED', useAuth: false },
          { client: 'WEB_CREATOR', useAuth: false },
          { client: 'ANDROID_VR', useAuth: false },
          ...(isTvOAuth ? [{ client: 'TV' as ClientType, useAuth: true }] : [])
        ];
  const isAvailable = ({ client }: CandidateSpec): boolean => {
    if (excludedClients?.has(client)) return false;
    if (!isClientPaused(client)) return true;
    debugInfo[client] = 'Paused after a YouTube rate limit';
    return false;
  };
  const allSpecs = rankStreamClients(rawSpecs.filter(isAvailable));

  const discoveryStart = Date.now();

  const trySpec = async (
    spec: CandidateSpec,
    poToken?: string,
    signal?: AbortSignal,
    overrideInnertube?: Innertube
  ): Promise<DiscoveryCandidateResult | null> => {
    const isMobileClient = ['IOS', 'VISIONOS', 'ANDROID', 'ANDROID_VR', 'TV_SIMPLY'].includes(
      spec.client
    );
    let targetInnertube =
      overrideInnertube ??
      (spec.useAuth ? innertube : isMobileClient ? cleanInnertube : webInnertube);
    const canRenewVisitor = !overrideInnertube && spec.client === 'VISIONOS';
    const maxAttempts = canRenewVisitor ? MAX_VISITOR_ATTEMPTS : 1;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await resolveCandidate(
          spec,
          vid,
          streamType,
          targetInnertube,
          innertube.session.player,
          poToken,
          signal,
          preferredFile
        );
      } catch (err) {
        if (signal?.aborted) return null;
        const msg = err instanceof Error ? err.message : String(err);
        reportClientError(spec.client, msg);
        debugInfo[spec.client] = msg;
        if (!isRefusedLink(msg) || attempt === maxAttempts) return null;
        targetInnertube = await renewCleanInnertube(targetInnertube);
      }
    }
    return null;
  };

  const raceSpecs = async (
    specs: CandidateSpec[],
    poToken?: string,
    overrideInnertube?: Innertube
  ): Promise<DiscoveryCandidateResult | null> => {
    const resolvedCandidates: DiscoveryCandidateResult[] = [];
    const raceController = new AbortController();
    try {
      const winner = await raceStaggered(
        specs.map((spec) => async () => {
          const candidateResult = await trySpec(
            spec,
            poToken,
            raceController.signal,
            overrideInnertube
          );
          if (!candidateResult) {
            throw new Error(`No stream from ${spec.client}`);
          }
          resolvedCandidates.push(candidateResult);
          if (streamType === 'video' && (candidateResult.cached.height || 0) < 1080) {
            throw new Error(`Low resolution video from ${spec.client}`);
          }
          if (streamType === 'audio' && candidateResult.cached.hasVideo) {
            throw new Error(`Combined video+audio format from ${spec.client}`);
          }
          if (streamType === 'audio' && candidateResult.isDrc) {
            throw new Error(`DRC audio format from ${spec.client}`);
          }
          return candidateResult;
        }),
        CLIENT_STAGGER
      );
      recordStreamStat(event, {
        videoId: vid,
        client: winner.client,
        durationMs: winner.durationMs,
        status: 'resolved',
        isDeciphered: winner.isDeciphered,
        formatsCount: winner.formatsCount,
        contentLength: winner.cached.contentLength
      });
      return winner;
    } catch {
      if (resolvedCandidates.length > 0) {
        if (streamType === 'video') {
          resolvedCandidates.sort((a, b) => (b.cached.height || 0) - (a.cached.height || 0));
        } else {
          resolvedCandidates.sort(
            (a, b) =>
              Number(Boolean(a.cached.hasVideo)) - Number(Boolean(b.cached.hasVideo)) ||
              Number(a.isDrc) - Number(b.isDrc)
          );
        }
        const best = resolvedCandidates[0];
        if (best) {
          recordStreamStat(event, {
            videoId: vid,
            client: best.client,
            durationMs: best.durationMs,
            status: 'resolved',
            isDeciphered: best.isDeciphered,
            formatsCount: best.formatsCount,
            contentLength: best.cached.contentLength
          });
          return best;
        }
      }
      return null;
    } finally {
      raceController.abort();
    }
  };

  let result = await raceSpecs(allSpecs);

  if (!result && !Object.keys(debugInfo).every((client) => isClientPaused(client))) {
    const poData = await mintPoTokenForVideo(vid);
    if (poData?.poToken && poData?.visitorData) {
      const poInnertube = await createPoInnertube(poData.visitorData, poData.poToken);
      const rawPoSpecs: CandidateSpec[] = [
        { client: 'MWEB', useAuth: false },
        { client: 'WEB', useAuth: false },
        { client: 'YTMUSIC', useAuth: false },
        { client: 'TV_SIMPLY', useAuth: false },
        { client: 'TV_EMBEDDED', useAuth: false },
        { client: 'WEB_CREATOR', useAuth: false },
        { client: 'IOS', useAuth: false },
        { client: 'VISIONOS', useAuth: false }
      ];
      const poSpecs = rawPoSpecs.filter(isAvailable);

      result = await raceSpecs(poSpecs, poData.poToken, poInnertube);
    }
  }

  if (result) {
    return result.cached;
  }

  recordStreamStat(event, {
    videoId: vid,
    client: 'ALL_FAILED',
    durationMs: Date.now() - discoveryStart,
    status: 'failed',
    isDeciphered: false,
    formatsCount: 0,
    errorMessage: Object.values(debugInfo).join('; ')
  });
  return null;
}

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const videoId = query['v'] as string | undefined;
  const streamType = (query['type'] as string | undefined) ?? 'audio';
  const shouldRedirect = query['redirect'] === '1' || query['redirect'] === 'true';
  const { t } = useServerTranslation(event);
  const clientRange = getRequestHeader(event, 'range');
  const parsedRange = parseByteRange(clientRange);

  if (!videoId || videoId.trim().length === 0 || videoId === 'undefined') {
    throw createError({ statusCode: 400, message: t('player.errors.missingVideoId') });
  }

  const vid = videoId.trim();
  const cacheKey = streamType === 'video' ? `${vid}_video` : `${vid}_${streamType}`;
  const previousFile = parsedRange.start > 0 ? streamCache.get(cacheKey) : undefined;
  const cached = getCachedStreamEntry(cacheKey);

  if (cached) {
    if (parsedRange.start === 0) {
      const lastHit = recentHitLogTimestamps.get(vid) || 0;
      if (Date.now() - lastHit > HIT_LOG_DEDUPE_MS) {
        recentHitLogTimestamps.set(vid, Date.now());
        if (recentHitLogTimestamps.size > 500) {
          const now = Date.now();
          for (const [k, ts] of recentHitLogTimestamps.entries()) {
            if (now - ts > HIT_LOG_DEDUPE_MS * 2) {
              recentHitLogTimestamps.delete(k);
            }
          }
        }
        recordStreamStat(event, {
          videoId: vid,
          client: cached.client,
          durationMs: 0,
          status: 'hit',
          isDeciphered: false,
          formatsCount: 0,
          contentLength: cached.contentLength
        });
      }
    }

    const validRange = getValidRange(parsedRange, cached.contentLength, cached.client);
    if (!validRange) {
      return sendRangeNotSatisfiable(event, cached.contentLength, cached.mimeType);
    }

    if (shouldRedirect) {
      return sendRedirect(event, cached.url, 302);
    }

    const clientAbortController = new AbortController();
    if (event.node?.res) {
      event.node.res.once('close', () => {
        if (!event.node.res.writableEnded) {
          clientAbortController.abort();
        }
      });
    }

    const cachedFetch = await fetchStreamChunk(
      cacheKey,
      cached,
      validRange,
      clientAbortController.signal
    );

    if (cachedFetch.buffer) {
      return sendBufferedChunk(event, cachedFetch, validRange, cached.contentLength, cached);
    }

    if (cachedFetch.isRangeNotSatisfiable) {
      return sendRangeNotSatisfiable(event, cached.contentLength, cached.mimeType);
    }

    if (cachedFetch.statusText === 'Aborted' || clientAbortController.signal.aborted) {
      return send(event, new Uint8Array(0));
    }

    if (cachedFetch.isFatalError) {
      streamCache.delete(cacheKey);
    }
  }

  const clientAbortController = new AbortController();
  if (event.node?.res) {
    event.node.res.once('close', () => {
      if (!event.node.res.writableEnded) {
        clientAbortController.abort();
      }
    });
  }

  const debugInfo: Record<string, string> = {};
  const excludedClients = new Set<ClientType>();

  const recentFailure = failedDiscoveries.get(cacheKey);
  if (recentFailure) {
    if (Date.now() < recentFailure.until) {
      throw createError({
        statusCode: 500,
        message: t('player.errors.extractFailed', { msg: recentFailure.message }),
        data: { debugInfo: recentFailure.debugInfo }
      });
    }
    failedDiscoveries.delete(cacheKey);
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    let discoveryPromise = attempt === 0 ? inFlightDiscovery.get(cacheKey) : undefined;
    if (!discoveryPromise) {
      discoveryPromise = discoverStream(
        event,
        vid,
        streamType,
        debugInfo,
        excludedClients,
        previousFile
      );
      if (attempt === 0) {
        inFlightDiscovery.set(cacheKey, discoveryPromise);
      }
    }

    const discovered = await discoveryPromise.finally(() => {
      if (attempt === 0) {
        inFlightDiscovery.delete(cacheKey);
      }
    });

    if (!discovered) {
      break;
    }

    setCachedStreamEntry(cacheKey, discovered);
    failedDiscoveries.delete(cacheKey);

    if (previousFile && !isSameStreamFile(previousFile, discovered)) {
      throw createError({ statusCode: 410, message: t('player.errors.streamReplaced') });
    }

    const validRange = getValidRange(parsedRange, discovered.contentLength, discovered.client);
    if (!validRange) {
      return sendRangeNotSatisfiable(event, discovered.contentLength, discovered.mimeType);
    }

    if (shouldRedirect) {
      return sendRedirect(event, discovered.url, 302);
    }

    const streamFetch = await fetchStreamChunk(
      cacheKey,
      discovered,
      validRange,
      clientAbortController.signal
    );

    if (streamFetch.buffer) {
      return sendBufferedChunk(
        event,
        streamFetch,
        validRange,
        discovered.contentLength,
        discovered
      );
    }

    if (streamFetch.isRangeNotSatisfiable) {
      return sendRangeNotSatisfiable(event, discovered.contentLength, discovered.mimeType);
    }

    if (streamFetch.statusText === 'Aborted' || clientAbortController.signal.aborted) {
      return send(event, new Uint8Array(0));
    }

    streamCache.delete(cacheKey);
    excludedClients.add(discovered.client);
    debugInfo[discovered.client] =
      `Stream fetch failed: ${streamFetch.statusText || 'unknown error'}`;
  }

  if (debugInfo['TV']?.includes('page needs to be reloaded')) {
    resetAuthenticatedInnertube();
  }

  const isBotChallenge = Object.values(debugInfo).some(
    (m) => m.includes('Sign in to confirm you') || m.includes('Please sign in')
  );
  const isIpBlocked = Object.values(debugInfo).every(
    (m) =>
      m.includes('LOGIN_REQUIRED') ||
      m.includes('Sign in to confirm you') ||
      m.includes('This video is unavailable') ||
      m.includes('UNPLAYABLE')
  );
  const failureReason =
    isBotChallenge && isIpBlocked
      ? 'YouTube IP block on server (datacenter IP). This video cannot be streamed from this server.'
      : isBotChallenge
        ? 'YouTube bot protection active (LOGIN_REQUIRED). Please authorize via pnpm youtube:login.'
        : 'All clients failed';

  if (failedDiscoveries.size >= MAX_FAILED_DISCOVERY_ENTRIES) {
    const oldestKey = failedDiscoveries.keys().next().value;
    if (oldestKey !== undefined) {
      failedDiscoveries.delete(oldestKey);
    }
  }
  failedDiscoveries.set(cacheKey, {
    until:
      Date.now() +
      (isLastingRefusal(Object.values(debugInfo))
        ? LASTING_REFUSAL_TTL_MS
        : FAILED_DISCOVERY_TTL_MS),
    message: failureReason,
    debugInfo: { ...debugInfo }
  });

  throw createError({
    statusCode: 500,
    message: t('player.errors.extractFailed', { msg: failureReason }),
    data: { debugInfo }
  });
});
