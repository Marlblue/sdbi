import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';

/**
 * Pemeriksaan waktu-konstan header `Authorization: Bearer $CRON_SECRET` untuk cron cPanel
 * dan endpoint diagnosis.
 *
 * `!==` biasa membocorkan berapa karakter awal yang benar lewat waktu respons, dan dengan
 * cukup banyak percobaan rahasianya bisa ditebak.
 */
export function isAuthorizedCronRequest(request: NextRequest, cronSecret: string): boolean {
  const header = request.headers.get('authorization');
  if (!header) return false;

  // timingSafeEqual melempar kalau panjangnya beda, jadi keduanya di-hash dulu (selalu 32 byte).
  const expected = crypto.createHash('sha256').update(`Bearer ${cronSecret}`).digest();
  const actual = crypto.createHash('sha256').update(header).digest();
  return crypto.timingSafeEqual(expected, actual);
}
