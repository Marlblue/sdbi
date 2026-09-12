/**
 * Alamat publik situs ini, dan pemeriksaan apakah alamat itu benar-benar bisa
 * dijangkau dari luar.
 *
 * Dikumpulkan di satu berkas karena kedua panel blast (tiket dan sertifikat)
 * memakai keduanya dengan isi yang identik baris per baris, dan aturan rentang
 * IP privat di bawah adalah hal yang harus benar tapi tidak pernah kelihatan
 * salah dari layar admin. Tanpa impor Next supaya bisa diuji langsung, mengikuti
 * pola yang sama seperti formInput.ts dan midtransWebhook.ts.
 */

/** NEXT_PUBLIC_SITE_URL tanpa garis miring di ujung, atau string kosong. */
export function siteBase(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');
}

/**
 * Alamat yang dipakai kalau NEXT_PUBLIC_SITE_URL belum terisi.
 *
 * Ada karena sebagian pemanggil TIDAK boleh menghasilkan tautan kosong: tautan
 * "lanjutkan pembayaran" di email dan alamat balik Snap sama-sama diklik orang
 * di luar aplikasi, dan `/pesanan/xxx` tanpa domain di depannya bukan tautan
 * yang bisa dibuka dari inbox.
 *
 * Yang TIDAK memakainya adalah pemanggil yang justru perlu tahu alamatnya belum
 * benar: lampiran QR Fonnte lebih baik sengaja tidak dikirim daripada dikirim
 * menunjuk localhost. Lihat isPublicBase().
 */
export const SITE_URL_BAWAAN = 'https://sekolahdigitalbisnis.com';

/** siteBase(), tapi tidak pernah kosong. */
export function siteBaseAtauBawaan(): string {
  return siteBase() || SITE_URL_BAWAAN;
}

/**
 * Apakah `base` bisa dijangkau server Fonnte.
 *
 * Fonnte mengunduh sendiri URL gambar dari servernya, jadi alamat yang cuma
 * hidup di jaringan kita (localhost saat `pnpm dev`, atau IP LAN) ditolak
 * dengan "url must public url", dan penolakan itu MEMBATALKAN SELURUH PESAN,
 * bukan hanya lampirannya. Lebih baik gambarnya sengaja tidak dikirim daripada
 * tiketnya tidak sampai sama sekali.
 */
export function isPublicBase(base: string): boolean {
  try {
    // URL.hostname menyimpan alamat IPv6 LENGKAP DENGAN kurung sikunya
    // ("[::1]"), jadi pembandingan langsung ke '::1' yang berdiri di sini
    // sebelumnya tidak pernah cocok sekali pun, dan localhost IPv6 lolos
    // terbaca sebagai alamat publik.
    const hostname = new URL(base).hostname.replace(/^\[|\]$/g, '');
    if (hostname === 'localhost' || hostname === '::1' || hostname.endsWith('.local')) return false;
    if (/^127\./.test(hostname) || /^10\./.test(hostname) || /^192\.168\./.test(hostname)) return false;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(hostname)) return false;
    return true;
  } catch {
    return false;
  }
}
