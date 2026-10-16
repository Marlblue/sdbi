/**
 * Pembersihan nilai dari formulir publik sebelum masuk Google Sheets dan pesan WhatsApp
 * panitia, dua tujuan yang bisa membaca teks sebagai perintah. Tanpa impor Next supaya bisa
 * diuji langsung.
 */

/** Pagar panjang satu isian, supaya kiriman raksasa tidak mendarat utuh di Sheet dan WhatsApp. */
export const DEFAULT_MAX_LENGTH = 120;

/** Alamat email sah bisa panjang; 254 adalah batas dari RFC 5321. */
export const EMAIL_MAX_LENGTH = 254;

/**
 * Bentuk email yang diterima setiap formulir, di satu tempat supaya sisi klien dan server satu
 * formulir tidak bisa berselisih. Ekor domain minimal dua huruf (tidak ada TLD satu huruf).
 * Sengaja tidak mencoba RFC 5322: alamatnya sungguhan atau bukan terbukti saat dikirimi email.
 */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Apakah `value` berbentuk alamat email. Dipangkas dulu di pemanggil. */
export function isEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value);
}

/**
 * Nilai form yang sudah dipangkas dan dibatasi panjangnya, atau string kosong
 * kalau yang datang bukan teks.
 */
export function readField(value: unknown, maxLength: number = DEFAULT_MAX_LENGTH): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

/**
 * Isian jebakan, tersembunyi dari manusia; yang mengisinya hampir pasti bot. Namanya sengaja
 * terdengar wajar supaya bot tidak melewatinya.
 */
export const ISIAN_JEBAKAN = 'situs';

/**
 * Apakah kiriman ini mengisi isian jebakan. Pemanggil membalas sukses tanpa
 * menulis apa pun, supaya bot tidak belajar bahwa kirimannya ditolak.
 */
export function kenaJebakan(body: Record<string, unknown>): boolean {
  const nilai = body[ISIAN_JEBAKAN];
  return typeof nilai === 'string' && nilai.trim() !== '';
}

/** Karakter pembuka yang membuat Sheets memperlakukan isi sel sebagai rumus. */
const FORMULA_STARTERS = new Set(['=', '+', '-', '@']);

/**
 * Nilai yang aman ditulis ke Google Sheets lewat webhook Apps Script. appendRow() mengurai sel
 * yang diawali "=", "+", "-", atau "@" sebagai rumus, sehingga pengisi form bisa menanam
 * `=IMPORTXML(...)` yang mengirim seluruh daftar peserta ke server-nya saat sheet dibuka.
 *
 * Diberi tanda kutip tunggal (penanda "paksa teks" milik Sheets), bukan dibuang karakternya:
 * nomor WhatsApp sah diawali "+". Jalur Sheets API di bootcampSheet.ts tidak butuh ini karena
 * memakai `valueInputOption: 'RAW'`.
 */
export function sheetSafe(value: string): string {
  if (!value) return value;
  return FORMULA_STARTERS.has(value[0]) ? `'${value}` : value;
}

/** Sama seperti sheetSafe, untuk seluruh nilai teks dalam satu payload. */
export function sheetSafePayload<T extends Record<string, unknown>>(payload: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    out[key] = typeof value === 'string' ? sheetSafe(value) : value;
  }
  return out as T;
}

/**
 * Nilai yang aman ditempel ke notifikasi WhatsApp panitia. Notifikasinya blok berbaris tetap
 * ("Nama: ...", "WhatsApp: ..."), dan satu baris baru di isian cukup untuk memalsukan blok kedua
 * dengan nomor pengirim sendiri. Tanda bintang dibiarkan: nama usaha ada yang memakainya.
 */
export function oneLine(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/**
 * Apakah nomor internasional (dengan kode negara) punya 8-15 digit (batas E.164). Sengaja
 * longgar karena nomor dari negara mana pun diterima; yang ditahan cuma isian yang jelas tidak
 * bisa dihubungi seperti "123".
 */
export function nomorTeleponWajar(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}
