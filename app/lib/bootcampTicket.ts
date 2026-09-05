/**
 * Format kode tiket bootcamp, dipakai bersama oleh halaman tiket, endpoint QR,
 * dan layar check-in panitia.
 *
 * Kode ini yang berdiri sendiri sebagai bukti lunas, jadi harus cukup acak
 * untuk tidak bisa ditebak (32^8 ≈ 1,1 triliun kemungkinan untuk ~50 tiket
 * terbit), tapi masih bisa dibacakan lewat telepon dan diketik manual di meja
 * registrasi kalau kamera panitia bermasalah.
 */

/**
 * Tanpa 0/O dan 1/I/L: kode ini akan dibacakan dan diketik ulang manusia di
 * meja registrasi, dan pasangan huruf-angka itulah yang paling sering salah.
 */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_LENGTH = 8;
const PREFIX = 'SDBI';

export const TICKET_CODE_PATTERN = new RegExp(
  `^${PREFIX}-[${ALPHABET}]{${CODE_LENGTH}}$`
);

/** Kode baru yang belum tentu unik: pemanggil wajib cek bentrok ke sheet. */
export function generateTicketCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  let code = '';
  for (const byte of bytes) {
    // Modulo bias di sini tidak dihitung sebagai masalah: 256 % 31 memang tidak
    // habis, tapi selisih peluang antar huruf < 0,5% dan yang kita lawan cuma
    // tebakan acak, bukan analisis kripto.
    code += ALPHABET[byte % ALPHABET.length];
  }
  return `${PREFIX}-${code}`;
}

/**
 * Menormalkan apa pun yang masuk dari URL, input manual panitia, atau hasil
 * scan QR menjadi satu kode baku, atau null kalau bukan kode tiket.
 *
 * Scanner mengembalikan URL utuh (`https://.../tiket/SDBI-XXXX`), panitia
 * mengetik tanpa tanda hubung, dan HP kadang menyisipkan spasi. Ketiganya
 * harus mendarat di kode yang sama, bukan tiga hasil "tidak ditemukan".
 */
export function normalizeTicketCode(input: string): string | null {
  let value = input.trim();

  // Hasil scan berupa URL: ambil ruas terakhir path-nya.
  if (/^https?:\/\//i.test(value)) {
    try {
      const segments = new URL(value).pathname.split('/').filter(Boolean);
      value = segments[segments.length - 1] ?? '';
    } catch {
      return null;
    }
  }

  // decodeURIComponent melempar URIError untuk urutan persen yang cacat
  // ("SDBI-2345678%"), dan yang dinormalkan di sini datang langsung dari URL
  // publik: /tiket/[kode], /api/tiket-qr/[kode], dan body /api/bootcamp-klaim.
  // Dibiarkan melempar, satu permintaan iseng jadi 500 alih-alih jawaban "bukan
  // kode tiket" yang sudah disiapkan pemanggilnya. Gagal dekode memang berarti
  // itu, jadi jawabannya null seperti masukan tidak sah lainnya.
  try {
    value = decodeURIComponent(value);
  } catch {
    return null;
  }

  value = value.toUpperCase().replace(/[\s-]/g, '');
  if (value.startsWith(PREFIX)) value = value.slice(PREFIX.length);
  if (value.length !== CODE_LENGTH) return null;

  const code = `${PREFIX}-${value}`;
  return TICKET_CODE_PATTERN.test(code) ? code : null;
}

/** URL tiket yang di-encode ke dalam QR dan dikirim ke peserta. */
export function ticketUrl(code: string): string {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');
  return `${base}/tiket/${code}`;
}
