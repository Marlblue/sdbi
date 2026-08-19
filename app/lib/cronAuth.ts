import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';

/**
 * Constant-time check of the `Authorization: Bearer $CRON_SECRET` header used by
 * the cPanel cron job and the deploy preflight endpoint.
 *
 * A plain `!==` on the header leaks how many leading characters were right via
 * response timing, which over enough requests is enough to recover the secret.
 * The Midtrans webhook already compares signatures with `timingSafeEqual`; these
 * routes guard a secret of the same weight, so they compare the same way.
 */
export function isAuthorizedCronRequest(request: NextRequest, cronSecret: string): boolean {
  const header = request.headers.get('authorization');
  if (!header) return false;

  // timingSafeEqual throws on a length mismatch, so hash both sides first: the
  // digests are always 32 bytes, and the comparison stays constant-time.
  const expected = crypto.createHash('sha256').update(`Bearer ${cronSecret}`).digest();
  const actual = crypto.createHash('sha256').update(header).digest();
  return crypto.timingSafeEqual(expected, actual);
}
