import { createHmac, timingSafeEqual } from 'node:crypto';

const TICKET_CONTEXT = 'stream-ticket';

export const STREAM_TICKET_LIFETIME_MS = 24 * 60 * 60 * 1000;

function createSignature(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(`${TICKET_CONTEXT}:${payload}`).digest('base64url');
}

export function createStreamTicket(sub: string, secret: string, now: number = Date.now()): string {
  const payload = `${Buffer.from(sub).toString('base64url')}.${now + STREAM_TICKET_LIFETIME_MS}`;
  return `${payload}.${createSignature(payload, secret)}`;
}

export function readStreamTicket(
  ticket: string,
  secret: string,
  now: number = Date.now()
): string | null {
  const [encodedSub, expiresAt, signature, ...rest] = ticket.split('.');
  if (!encodedSub || !expiresAt || !signature || rest.length > 0) {
    return null;
  }

  const expected = Buffer.from(createSignature(`${encodedSub}.${expiresAt}`, secret));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return null;
  }

  return Number(expiresAt) > now ? Buffer.from(encodedSub, 'base64url').toString() : null;
}
