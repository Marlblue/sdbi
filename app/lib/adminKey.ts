/**
 * Pemeriksaan kekuatan rahasia yang diketik manusia ke panel env cPanel.
 *
 * BOOTCAMP_ADMIN_KEY, BOOTCAMP_CHECKIN_KEY, dan CRON_SECRET semuanya
 * dibandingkan konstan-waktu, jadi tidak ada yang bisa dikorek lewat waktu
 * balasan. Yang tidak dijaga apa pun adalah nilainya sendiri: kalau yang
 * terpasang ternyata "sdbi2026", seluruh gerbang itu jatuh dalam hitungan menit
 * dan tidak ada satu baris pun yang menunjukkannya. Batas laju cuma memperlambat
 * penebakan dari satu IP, dan yang dijaga BOOTCAMP_ADMIN_KEY adalah tombol yang
 * mem-blast WhatsApp ke seluruh peserta.
 *
 * Murni dan tanpa impor Next supaya bisa diuji langsung, mengikuti pola yang
 * sama seperti secretCompare.ts dan siteUrl.ts.
 */

/**
 * Panjang minimum untuk rahasia yang tidak pernah diketik manusia:
 * CRON_SECRET dan BOOTCAMP_ADMIN_KEY, keduanya cukup disalin-tempel sekali.
 *
 * 24 karakter acak jauh di atas apa pun yang bisa ditebak. Angkanya bukan aturan
 * kriptografi, cuma garis yang memisahkan "dibangkitkan" dari "diketik sendiri".
 */
export const MIN_SECRET_LENGTH = 24;

/**
 * Batas yang lebih rendah untuk BOOTCAMP_CHECKIN_KEY, mengikuti tradeoff yang
 * sudah ditimbang di .env.example: kunci itu diketik ulang di HP oleh beberapa
 * panitia di meja registrasi, jadi panjangnya sengaja dibatasi kenyamanan.
 * Yang tetap dijaga di sini cuma lantainya, supaya PIN empat angka tidak lolos.
 */
export const MIN_CHECKIN_KEY_LENGTH = 8;

/** Nilai bawaan .env.example yang tidak pernah diganti. */
const PLACEHOLDER = 'generate_random_string_here';

/**
 * Keterangan singkat kenapa sebuah rahasia lemah, atau null kalau tidak ada
 * yang perlu dilaporkan. Tidak pernah memuat nilainya.
 */
export function secretWeakness(
  value: string | undefined,
  min: number = MIN_SECRET_LENGTH
): string | null {
  if (!value) return 'tidak di-set';
  if (value !== value.trim()) return 'ada spasi/baris baru di awal atau akhir';
  if (value === PLACEHOLDER) return 'masih nilai contoh dari .env.example';
  if (value.length < min) {
    return `cuma ${value.length} karakter, minimal ${min}`;
  }
  // Satu ragam karakter saja berarti ruang tebakannya jauh lebih kecil daripada
  // yang panjangnya janjikan: 30 huruf kecil semua masih mungkin sebuah kalimat.
  const ragam = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/].filter((pola) => pola.test(value)).length;
  if (ragam < 2) return 'cuma satu ragam karakter, kemungkinan bukan nilai acak';
  return null;
}

/**
 * Kunci panitia dan kunci admin tidak boleh sama.
 *
 * Keduanya membuka hal yang sangat berbeda: yang satu memindai tiket di pintu
 * dan dipegang setiap panitia, yang satu mem-blast WhatsApp ke seluruh peserta.
 * .env.example sudah memintanya dibedakan, tapi permintaan itu tidak pernah
 * diperiksa siapa pun.
 */
export function keysCollide(adminKey: string | undefined, checkinKey: string | undefined): boolean {
  return Boolean(adminKey) && adminKey === checkinKey;
}
