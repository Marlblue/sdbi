import crypto from 'node:crypto';

// Midtrans menolak order_id lebih dari 50 karakter, dan sebagian slug (mis.
// tiktok-content-creator-mastery) melebihinya, jadi slug-nya dipotong.
export const ORDER_ID_MAX_LENGTH = 50;
export const ORDER_ID_PREFIX = 'ECOURSE-';

/**
 * Byte acak setelah timestamp.
 *
 * Di dalam milidetik yang sama, hanya byte ini yang mencegah dua pembeli mendapat id sama
 * (insert-nya gagal dan salah satu checkout rusak). Enam byte: peluang tabrakan sekitar
 * satu per dua miliar.
 *
 * Dari crypto, bukan Math.random: order id muncul di URL /pesanan/[orderId], jadi tidak
 * boleh bisa ditebak dari id lain.
 */
const RANDOM_BYTES = 6;

export function buildOrderId(slug: string): string {
  const suffix = `-${Date.now().toString(36)}${crypto.randomBytes(RANDOM_BYTES).toString('hex')}`;
  const slugRoom = ORDER_ID_MAX_LENGTH - ORDER_ID_PREFIX.length - suffix.length;
  return `${ORDER_ID_PREFIX}${slug.slice(0, slugRoom)}${suffix}`;
}
