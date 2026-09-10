import { headers } from 'next/headers';
import { getClientIp, isRateLimited } from './rateLimit';

/**
 * Gerbang laju untuk HALAMAN, bukan route handler.
 *
 * /akses/[token] dan /pesanan/[orderId] sama-sama `force-dynamic` dan
 * sama-sama menembak Supabase sekali per kunjungan, tanpa penjaga apa pun di
 * depannya. Tokennya memang tidak bisa ditebak, jadi yang dijaga di sini bukan
 * kerahasiaan melainkan beban: satu skrip yang memuat ulang alamat yang sama
 * ribuan kali menghabiskan koneksi database yang dipakai checkout.
 *
 * Longgar dengan sengaja. Pembeli yang menunggu pembayarannya terkonfirmasi
 * memang menyegarkan halamannya berkali-kali, dan satu keluarga di belakang
 * satu IP rumah harus tetap muat.
 */
const LIMIT = 60;
const WINDOW_MS = 5 * 60 * 1000;

/** true kalau kunjungan ini harus ditolak tanpa menyentuh database. */
export async function halamanDibatasi(prefix: string): Promise<boolean> {
  const ip = getClientIp({ headers: await headers() });
  return isRateLimited(`halaman-${prefix}:${ip}`, LIMIT, WINDOW_MS);
}
