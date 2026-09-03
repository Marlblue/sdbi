import type { Order } from './orders';

/**
 * The time-based gates on an order, kept in their own module so they carry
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

/**
 * The cutoff for pending orders that carry no `payment_expires_at` at all:
 * rows from before migration 0004, and checkouts whose Snap page was created
 * but whose deadline `attachSnapPaymentDetails` failed to store.
 *
 * Deliberately looser than the 24h window sent to Midtrans. This number does
 * not have to match the one in the route, it only must never be shorter: its
 * job is sweeping orders whose deadline was never recorded, not pre-empting a
 * deadline that was.
 */
const STALE_PENDING_HOURS = 25;

/** A pending order created before this instant is never going to be paid. */
export function stalePendingCutoff(now: Date = new Date()): Date {
  return new Date(now.getTime() - STALE_PENDING_HOURS * 60 * 60 * 1000);
}
