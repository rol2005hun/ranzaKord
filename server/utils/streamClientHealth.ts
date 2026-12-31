const RATE_LIMIT_PAUSE_MS = 10 * 60 * 1000;
const RATE_LIMIT_ERROR = /status code 429\b/;
const LASTING_REFUSAL =
  /private video|video is private|has been removed|no longer available|account .{0,40}terminated|copyright claim|not available in your country|blocked it in your country/i;

const REFUSED_LINK = /HTTP 403\b/;
const BOT_CHECK = /not a bot|please sign in/i;

const pausedUntil = new Map<string, number>();

export function reportClientError(client: string, message: string, now: number = Date.now()): void {
  if (RATE_LIMIT_ERROR.test(message)) pausedUntil.set(client, now + RATE_LIMIT_PAUSE_MS);
}

export function isClientPaused(client: string, now: number = Date.now()): boolean {
  return (pausedUntil.get(client) ?? 0) > now;
}

export function isRefusedLink(message: string): boolean {
  return REFUSED_LINK.test(message);
}

export function isLastingRefusal(messages: string[]): boolean {
  return (
    messages.some((message) => LASTING_REFUSAL.test(message)) &&
    !messages.some((message) => BOT_CHECK.test(message))
  );
}
