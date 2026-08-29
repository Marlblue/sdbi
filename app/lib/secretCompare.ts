import crypto from 'node:crypto';

/**
 * Perbandingan rahasia yang waktunya tidak bergantung isi, dipakai kunci panitia
 * dan kunci admin tiket.
 *
 * `provided !== expected` berhenti di karakter pertama yang berbeda, dan selisih
 * waktu balasan itu cukup untuk menebak rahasianya karakter demi karakter. Kedua
 * sisi di-hash lebih dulu supaya panjangnya selalu 32 byte, karena `timingSafeEqual`
 * melempar kalau panjangnya beda, dan panjang itu sendiri bocoran.
 */
export function matchesSecret(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}
