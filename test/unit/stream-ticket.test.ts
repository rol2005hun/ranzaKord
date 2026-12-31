import { describe, expect, it } from 'vitest';

import {
  createStreamTicket,
  readStreamTicket,
  STREAM_TICKET_LIFETIME_MS
} from '../../server/utils/streamTicket';

const SECRET = 'a-test-secret-with-32-characters';
const NOW = 1_800_000_000_000;

describe('stream ticket', () => {
  it('names the user it was made for', () => {
    expect(readStreamTicket(createStreamTicket('auth0|ű1', SECRET, NOW), SECRET, NOW)).toBe(
      'auth0|ű1'
    );
  });

  it('stops working when it expires', () => {
    const ticket = createStreamTicket('u1', SECRET, NOW);
    expect(readStreamTicket(ticket, SECRET, NOW + STREAM_TICKET_LIFETIME_MS - 1)).toBe('u1');
    expect(readStreamTicket(ticket, SECRET, NOW + STREAM_TICKET_LIFETIME_MS)).toBeNull();
  });

  it('rejects a changed user, a changed date and another secret', () => {
    const ticket = createStreamTicket('u1', SECRET, NOW);
    const [sub, expiresAt, signature] = ticket.split('.');
    const otherSub = Buffer.from('u2').toString('base64url');
    expect(readStreamTicket(`${otherSub}.${expiresAt}.${signature}`, SECRET, NOW)).toBeNull();
    expect(
      readStreamTicket(`${sub}.${Number(expiresAt) + 1}.${signature}`, SECRET, NOW)
    ).toBeNull();
    expect(readStreamTicket(ticket, `${SECRET}x`, NOW)).toBeNull();
  });

  it.each(['', 'abc', 'a.b', 'a.b.c', 'a.b.c.d'])('rejects the malformed ticket "%s"', (ticket) => {
    expect(readStreamTicket(ticket, SECRET, NOW)).toBeNull();
  });
});
