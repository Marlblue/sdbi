import crypto from 'node:crypto';

// Midtrans rejects transaction_details.order_id longer than 50 chars, and some
// slugs (mis. tiktok-content-creator-mastery) melebihi batas itu, jadi slug-nya
// dipotong agar muat.
export const ORDER_ID_MAX_LENGTH = 50;
export const ORDER_ID_PREFIX = 'ECOURSE-';

/**
 * Bytes of randomness appended after the timestamp.
 *
 * The timestamp only separates orders placed in different milliseconds, so
 * within one millisecond these bytes are the whole defence against two buyers
 * getting the same id — which would fail the insert and break one of their
 * checkouts. The previous four base36 characters gave 1.7M combinations, enough
 * that 500 ids drawn in the same millisecond collided about 7% of the time; CI
 * hit it. Six bytes moves that to roughly one in two billion.
 *
 * Drawn from crypto rather than Math.random for a second reason: an order id
 * appears in the /pesanan/[orderId] URL, so it should not be guessable from a
 * known one.
 */
const RANDOM_BYTES = 6;

export function buildOrderId(slug: string): string {
  const suffix = `-${Date.now().toString(36)}${crypto.randomBytes(RANDOM_BYTES).toString('hex')}`;
  const slugRoom = ORDER_ID_MAX_LENGTH - ORDER_ID_PREFIX.length - suffix.length;
  return `${ORDER_ID_PREFIX}${slug.slice(0, slugRoom)}${suffix}`;
}
