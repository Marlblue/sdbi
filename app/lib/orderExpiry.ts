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
 * Berapa lama setelah lunas /pesanan/[orderId] masih menampilkan tombol ke
 * /akses/<token>.
 *
 * Nomor pesanan bukan rahasia sekuat token akses: ia ada di URL finish Snap,
 * di email pengingat pembayaran, di riwayat browser, dan di dasbor Midtrans.
 * Selama halaman pesanan selalu menampilkan tombol akses, siapa pun yang
 * memegang nomor itu memegang tokennya juga. Satu jam cukup untuk pembeli yang
 * baru kembali dari halaman pembayaran; sesudah itu tautannya tetap ada di email
 * akses, yang memang satu-satunya salinan tetap milik pembeli.
 */
export const JENDELA_TOMBOL_AKSES_MS = 60 * 60 * 1000;

export function tombolAksesBolehTampil(
  order: Pick<Order, 'status' | 'paidAt' | 'accessToken'>,
  now: number = Date.now()
): boolean {
  if (order.status !== 'paid' || !order.accessToken || !order.paidAt) return false;
  return now - new Date(order.paidAt).getTime() <= JENDELA_TOMBOL_AKSES_MS;
}

/**
 * Refund penuh sudah mengakhiri aksesnya. Refund sebagian juga mengisi
 * refunded_at, tapi aksesnya tetap berjalan, jadi keduanya harus dicek bersama.
 */
export function aksesDiakhiriRefund(
  order: Pick<Order, 'refundedAt' | 'accessExpiresAt'>,
  now: number = Date.now()
): boolean {
  if (!order.refundedAt || !order.accessExpiresAt) return false;
  return new Date(order.accessExpiresAt).getTime() <= now;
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

/**
 * The PostgREST `or=` filter for pending orders whose window has closed.
 *
 * A null `payment_expires_at` falls back to `created_at`, since with no stored
 * deadline there is nothing to compare against now. The timestamps are quoted
 * because `.` and `:` are reserved inside an `or` filter; unquoted, PostgREST
 * splits the ISO string apart and rejects the whole query.
 */
export function filterPendingKedaluwarsa(now: Date = new Date()): string {
  const nowIso = now.toISOString();
  const staleIso = stalePendingCutoff(now).toISOString();
  return `payment_expires_at.lt."${nowIso}",and(payment_expires_at.is.null,created_at.lt."${staleIso}")`;
}

/**
 * How long past its deadline a pending order may stay unresolved before the
 * sweep stops waiting on Midtrans to settle it and marks it failed.
 *
 * Midtrans expires a transaction itself at the deadline we sent, so a
 * `pending` answer long after it means a channel that will never settle (a
 * challenge nobody reviewed, a VA that was never paid). Three days is far
 * beyond any channel's own window, and short enough that the buyer is not
 * left looking at "Selesaikan Pembayaran" for a week.
 */
const BATAS_TUNGGU_PENDING_MS = 3 * 24 * 60 * 60 * 1000;

export function lewatBatasTungguPending(
  order: Pick<Order, 'paymentExpiresAt' | 'createdAt'>,
  now: Date = new Date()
): boolean {
  const tenggat = order.paymentExpiresAt
    ? new Date(order.paymentExpiresAt).getTime()
    : new Date(order.createdAt).getTime() + STALE_PENDING_HOURS * 60 * 60 * 1000;
  return now.getTime() - tenggat > BATAS_TUNGGU_PENDING_MS;
}
