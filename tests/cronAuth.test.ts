import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { NextRequest } from 'next/server';
import { isAuthorizedCronRequest } from '../app/lib/cronAuth.ts';

// A throwaway value — never the real CRON_SECRET, since tests are committed.
const SECRET = 'test-cron-secret-0123456789abcdef';

// The helper only ever reads one header, so a minimal stand-in keeps the test
// free of a real NextRequest (and of pulling next/server into the runner).
function requestWith(authorization: string | null): NextRequest {
  return {
    headers: { get: (name: string) => (name === 'authorization' ? authorization : null) },
  } as unknown as NextRequest;
}

describe('isAuthorizedCronRequest', () => {
  it('accepts the correct bearer token', () => {
    assert.equal(isAuthorizedCronRequest(requestWith(`Bearer ${SECRET}`), SECRET), true);
  });

  it('rejects a wrong secret of the same length', () => {
    const wrong = 'x'.repeat(SECRET.length);
    assert.equal(isAuthorizedCronRequest(requestWith(`Bearer ${wrong}`), SECRET), false);
  });

  // Hashing both sides before timingSafeEqual exists precisely so a length
  // mismatch returns false rather than throwing and 500-ing the route.
  it('rejects a shorter secret without throwing', () => {
    assert.equal(isAuthorizedCronRequest(requestWith('Bearer short'), SECRET), false);
  });

  it('rejects a longer secret without throwing', () => {
    assert.equal(isAuthorizedCronRequest(requestWith(`Bearer ${SECRET}extra`), SECRET), false);
  });

  it('rejects a missing Authorization header', () => {
    assert.equal(isAuthorizedCronRequest(requestWith(null), SECRET), false);
  });

  it('rejects an empty Authorization header', () => {
    assert.equal(isAuthorizedCronRequest(requestWith(''), SECRET), false);
  });

  it('rejects the bare secret without the Bearer scheme', () => {
    assert.equal(isAuthorizedCronRequest(requestWith(SECRET), SECRET), false);
  });

  it('rejects a differently-cased scheme', () => {
    assert.equal(isAuthorizedCronRequest(requestWith(`bearer ${SECRET}`), SECRET), false);
  });

  it('rejects a prefix of the correct header', () => {
    assert.equal(
      isAuthorizedCronRequest(requestWith(`Bearer ${SECRET.slice(0, -1)}`), SECRET),
      false
    );
  });
});
