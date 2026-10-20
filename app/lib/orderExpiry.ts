import type { Order } from './orders';

/**
 * Batas-batas waktu sebuah order, di modul sendiri supaya tanpa impor Supabase dan bisa
 * dites langsung.
 */

/** Apakah masa akses setahun pembeli ke materinya sudah lewat. */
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
 * Apakah jendela bayar Snap 24 jam sudah tutup. Setelah itu snap_redirect_url mati dan
 * pembeli perlu order baru.
 */
export function isPaymentExpired(order: Order): boolean {
  if (!order.paymentExpiresAt) return false;
  return new Date(order.paymentExpiresAt).getTime() < Date.now();
}

/**
 * Batas untuk order pending tanpa `payment_expires_at`: baris dari sebelum migrasi 0004,
 * dan checkout yang tenggatnya gagal disimpan attachSnapPaymentDetails.
 *
 * Sengaja lebih longgar dari jendela 24 jam yang dikirim ke Midtrans. Angkanya tidak harus
 * sama, asal tidak pernah lebih pendek: tugasnya menyapu order tanpa tenggat tercatat,
 * bukan mendahului tenggat yang tercatat.
 */
const STALE_PENDING_HOURS = 25;

/** Order pending yang dibuat sebelum saat ini tidak akan pernah dibayar. */
export function stalePendingCutoff(now: Date = new Date()): Date {
  return new Date(now.getTime() - STALE_PENDING_HOURS * 60 * 60 * 1000);
}

/**
 * Filter `or=` PostgREST untuk order pending yang jendelanya sudah tutup.
 *
 * `payment_expires_at` kosong jatuh ke `created_at`. Waktunya dikutip karena `.` dan `:`
 * punya arti di dalam filter `or`; tanpa kutip PostgREST memecah string ISO-nya dan
 * menolak seluruh query.
 */
export function filterPendingKedaluwarsa(now: Date = new Date()): string {
  const nowIso = now.toISOString();
  const staleIso = stalePendingCutoff(now).toISOString();
  return `payment_expires_at.lt."${nowIso}",and(payment_expires_at.is.null,created_at.lt."${staleIso}")`;
}

/**
 * Berapa lama order pending boleh menggantung lewat tenggatnya sebelum sapuan berhenti
 * menunggu Midtrans dan menandainya gagal.
 *
 * Midtrans sendiri mengakhiri transaksi di tenggat yang kita kirim, jadi jawaban `pending`
 * lama sesudahnya berarti tidak akan pernah lunas (challenge yang tidak ditinjau, VA yang
 * tidak dibayar). Tiga hari jauh melewati jendela metode bayar mana pun, dan cukup pendek
 * supaya pembeli tidak melihat "Selesaikan Pembayaran" seminggu.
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
