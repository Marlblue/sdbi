import type { Order } from './orders';

/**
 * The two time-based gates on an order, kept in their own module so they carry
 * no Supabase import and can be exercised directly by `npm test`.
 */

/** Whether a buyer's 1-year window to open the purchased material has passed. */
export function isAccessExpired(order: Order): boolean {
  if (!order.accessExpiresAt) return false;
  return new Date(order.accessExpiresAt).getTime() < Date.now();
}

/**
 * Whether the 24h Snap payment window has closed. Once it has, the stored
 * snap_redirect_url is dead and the buyer needs a fresh order.
 */
export function isPaymentExpired(order: Order): boolean {
  if (!order.paymentExpiresAt) return false;
  return new Date(order.paymentExpiresAt).getTime() < Date.now();
}
