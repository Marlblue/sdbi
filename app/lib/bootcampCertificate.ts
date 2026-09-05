/**
 * Format kode & nomor sertifikat peserta bootcamp, dipakai bersama oleh halaman
 * sertifikat, panel admin, dan pesan WhatsApp-nya.
 *
 * Sengaja TIDAK memakai ulang helper di bootcampTicket.ts walau bentuk kodenya
 * mirip. File itu load-bearing untuk check-in di pintu, dan sertifikat dibangun
 * saat tiket sudah beredar di tangan peserta, dan merapikan keduanya jadi satu
 * generator berarti menyentuh jalur yang tidak boleh goyah demi kerapian yang
 * tidak dilihat siapa pun. Duplikasi dua puluh baris di sini lebih murah.
 *
 * Ada DUA penanda per sertifikat, dan keduanya memang beda pekerjaan:
 *
 * - `kode` (SERT-XXXXXXXX): acak, dipakai di URL. Halaman sertifikat menyebut
 *   nama orang, jadi alamatnya tidak boleh bisa ditebak berurutan. Kalau bisa,
 *   satu orang iseng bisa memanen seluruh daftar peserta.
 * - `nomor` (001/CERT-AISEO/SDBI/VIII/2026): berurutan, dicetak di kertas. Inilah
 *   dicari orang saat mengarsipkan atau memverifikasi sertifikatnya, dan yang
 *   bentuknya diharapkan formal oleh lembaga.
 */

/** Tanpa 0/O dan 1/I/L, alasan yang sama seperti kode tiket: dibacakan dan diketik ulang manusia. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_LENGTH = 8;
const PREFIX = 'SERT';

/**
 * Ruas seri pada nomor sertifikat: kode kegiatan, bulan (angka Romawi), tahun.
 * Diketik tetap, bukan diturunkan dari BOOTCAMP_EVENT.date: string tanggal di
 * sana ditulis untuk dibaca manusia ("25 Agustus 2026") dan mengurainya kembali
 * jadi bulan/tahun cuma menambah satu tempat baru untuk salah. Kalau bootcamp
 * berikutnya digelar, baris ini yang diubah.
 */
export const CERTIFICATE_SERIES = 'CERT-AISEO/SDBI/VIII/2026';

export const CERTIFICATE_CODE_PATTERN = new RegExp(
  `^${PREFIX}-[${ALPHABET}]{${CODE_LENGTH}}$`
);

/** Kode baru yang belum tentu unik: pemanggil wajib cek bentrok ke sheet. */
export function generateCertificateCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  let code = '';
  for (const byte of bytes) {
    code += ALPHABET[byte % ALPHABET.length];
  }
  return `${PREFIX}-${code}`;
}

/** Menormalkan kode dari URL, ketikan manual, atau tautan utuh jadi satu bentuk baku. */
export function normalizeCertificateCode(input: string): string | null {
  let value = input.trim();

  if (/^https?:\/\//i.test(value)) {
    try {
      const segments = new URL(value).pathname.split('/').filter(Boolean);
      value = segments[segments.length - 1] ?? '';
    } catch {
      return null;
    }
  }

  // Alasan sama seperti normalizeTicketCode: kode ini juga datang dari URL
  // publik (/sertifikat/[kode]) dan dari body /api/bootcamp-klaim, jadi urutan
  // persen yang cacat harus jadi null, bukan URIError yang lolos jadi 500.
  try {
    value = decodeURIComponent(value);
  } catch {
    return null;
  }

  value = value.toUpperCase().replace(/[\s-]/g, '');
  if (value.startsWith(PREFIX)) value = value.slice(PREFIX.length);
  if (value.length !== CODE_LENGTH) return null;

  const code = `${PREFIX}-${value}`;
  return CERTIFICATE_CODE_PATTERN.test(code) ? code : null;
}

/** Nomor urut -> nomor sertifikat yang tercetak. */
export function formatCertificateNumber(sequence: number): string {
  return `${String(sequence).padStart(3, '0')}/${CERTIFICATE_SERIES}`;
}

/**
 * Nomor urut di dalam sebuah nomor sertifikat, atau null kalau selnya bukan
 * nomor sertifikat sama sekali.
 *
 * Dipakai untuk melanjutkan penomoran dari yang sudah terbit. Longgar soal
 * seri: kalau tahun depan seri-nya berganti, nomor lama tetap terbaca sebagai
 * angka yang sudah terpakai: lebih baik melompati satu nomor daripada
 * menerbitkan dua sertifikat bernomor sama.
 */
export function parseCertificateSequence(value: string): number | null {
  const match = value.trim().match(/^(\d+)\s*\//);
  if (!match) return null;
  const sequence = Number(match[1]);
  return Number.isSafeInteger(sequence) && sequence > 0 ? sequence : null;
}

/** URL sertifikat yang dikirim ke peserta dan di-encode ke QR verifikasi. */
export function certificateUrl(code: string): string {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');
  return `${base}/sertifikat/${code}`;
}
