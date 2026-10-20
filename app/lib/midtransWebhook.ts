import crypto from 'node:crypto';

/**
 * Logika keputusan murni untuk webhook notifikasi Midtrans, tanpa impor Next/Supabase/Drive
 * supaya bisa dites langsung. Efek sampingnya di route handler; yang memutuskan APAKAH uang
 * benar-benar diterima ada di sini.
 */

export interface MidtransNotification {
  order_id?: unknown;
  status_code?: unknown;
  gross_amount?: unknown;
  signature_key?: unknown;
  transaction_status?: unknown;
  fraud_status?: unknown;
}

/**
 * Midtrans menandatangani tiap notifikasi dengan
 * sha512(order_id + status_code + gross_amount + serverKey).
 *
 * Hanya ini yang menghalangi POST orang asing dari mendapat materi berbayar gratis, jadi
 * apa pun yang janggal ditolak: field hilang atau bukan string, tanda tangan bukan hex,
 * atau panjangnya beda.
 */
export function isValidSignature(payload: MidtransNotification, serverKey: string): boolean {
  const { order_id, status_code, gross_amount, signature_key } = payload;
  if (
    typeof order_id !== 'string' ||
    typeof status_code !== 'string' ||
    typeof gross_amount !== 'string' ||
    typeof signature_key !== 'string' ||
    !/^[0-9a-f]+$/i.test(signature_key)
  ) {
    return false;
  }

  const expected = crypto
    .createHash('sha512')
    .update(order_id + status_code + gross_amount + serverKey)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'hex');
  const actualBuf = Buffer.from(signature_key, 'hex');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Apakah `gross_amount` notifikasi sama dengan yang kita tagih.
 *
 * Midtrans mengirimnya sebagai string desimal ("5000.00"), jadi dibandingkan sebagai angka
 * dengan rupiah bulat di baris kita: "5000" dan "5000.00" pembayaran yang sama.
 *
 * Tanda tangan sudah mengikat gross_amount ke server key, jadi orang luar tidak bisa
 * memalsukan nominal lebih murah. Ini lapis kedua: menangkap notifikasi sah yang milik
 * tagihan LAIN dari order yang akan dilepas materinya.
 */
export function isExpectedAmount(grossAmount: unknown, expectedAmount: number): boolean {
  if (typeof grossAmount !== 'string') return false;
  // Number('') dan Number('   ') sama-sama 0, bukan NaN; tanpa ini field kosong cocok
  // dengan order nol rupiah.
  const raw = grossAmount.trim();
  if (raw === '') return false;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return false;
  return parsed === expectedAmount;
}

export type TransactionOutcome = 'paid' | 'failed' | 'pending';

/**
 * Memetakan status transaksi/fraud Midtrans ke tindakan atas order.
 *
 * Yang halus `capture`: kartunya sudah ditagih, tapi uangnya baru milik kita setelah
 * pemeriksaan fraud bilang `accept`. `challenge` ditinjau manusia dan bisa ke dua arah,
 * jadi tetap pending: melepas materi saat challenge berarti memberi produk atas pembayaran
 * yang masih bisa dibatalkan.
 */
export function classifyTransaction(
  transactionStatus: string,
  fraudStatus: string
): TransactionOutcome {
  if (transactionStatus === 'settlement') return 'paid';
  if (transactionStatus === 'capture') {
    if (fraudStatus === 'accept') return 'paid';
    if (fraudStatus === 'deny') return 'failed';
    return 'pending';
  }
  if (
    transactionStatus === 'deny' ||
    transactionStatus === 'cancel' ||
    transactionStatus === 'expire'
  ) {
    return 'failed';
  }
  return 'pending';
}

export type PembatalanLunas = 'cabut' | 'kabari';

/**
 * Apa yang harus terjadi pada order LUNAS saat Midtrans melaporkan uangnya
 * ditarik kembali, atau null kalau statusnya bukan pembatalan.
 *
 * classifyTransaction() sengaja tidak disentuh: status-status ini memetakan ke
 * 'pending' di sana, dan itu tetap benar untuk order yang belum lunas (yang
 * memang tidak mungkin di-refund). Yang dulu hilang adalah order yang sudah
 * lunas: webhook berhenti di pemeriksaan status tanpa mencatat apa pun, jadi
 * chargeback kartu meninggalkan pembeli dengan akses setahun penuh.
 *
 * Asimetris dengan sengaja:
 * - `cabut` hanya untuk pembatalan PENUH. Uangnya kembali utuh, jadi haknya
 *   ikut berakhir.
 * - `kabari` untuk yang sebagian. Refund sebagian di bisnis ini hampir selalu
 *   kebijakan baik hati (potongan, kompensasi), bukan pembatalan pembelian, dan
 *   memutus akses atas dasar itu adalah kesalahan yang tidak bisa dibalikkan
 *   pembeli sendiri. Admin yang memutuskan.
 *
 * Tidak ada pemeriksaan nominal di sini, beda dengan jalur lunas: yang dilepas
 * bukan materi berbayar, melainkan pencabutan, dan tanda tangannya sudah
 * mengikat notifikasi ini ke server key kita.
 */
export function putuskanPembatalanLunas(transactionStatus: string): PembatalanLunas | null {
  if (transactionStatus === 'refund' || transactionStatus === 'chargeback') return 'cabut';
  if (transactionStatus === 'partial_refund' || transactionStatus === 'partial_chargeback') {
    return 'kabari';
  }
  return null;
}

export type KeputusanRekonsiliasi = 'lunas' | 'gagal' | 'biarkan';

/**
 * Apa yang harus dilakukan pada order pending yang jendela bayarnya sudah lewat,
 * menurut jawaban API status Midtrans (`GET /v2/{order_id}/status`).
 *
 * Ini yang menutup notifikasi yang hilang. Sapuan cron dulu langsung menandai
 * setiap order kedaluwarsa sebagai `failed`, padahal order yang notifikasi
 * lunasnya tidak pernah sampai (Supabase sedang tidur, proses restart) juga
 * terlihat persis begitu dari database. Pembeli yang sudah membayar lalu
 * diberi tahu "tidak ada biaya yang tertagih".
 *
 * Aturannya sengaja asimetris, sama seperti webhook:
 * - `lunas` hanya kalau jawabannya bertanda tangan sah, untuk order ini, dan
 *   nominalnya cocok. Jawaban ini datang dari permintaan kita sendiri lewat
 *   TLS, tapi yang dilepas setelahnya adalah materi berbayar, jadi syaratnya
 *   tidak dilonggarkan.
 * - `gagal` untuk transaksi yang memang gagal atau tidak pernah ada (pembeli
 *   menutup Snap sebelum memilih channel), dan untuk pending yang sudah
 *   melewati batas tunggu.
 * - `biarkan` untuk semua yang tidak jelas: API tidak terjawab, balasan tak
 *   terbaca, nominal tidak cocok. Menandai gagal atas dasar ketidaktahuan
 *   adalah persis kesalahan yang sedang diperbaiki di sini; sapuan jam
 *   berikutnya bertanya lagi.
 */
export function putuskanRekonsiliasi(input: {
  httpStatus: number;
  body: unknown;
  serverKey: string;
  orderId: string;
  expectedAmount: number;
  /** Jendela bayar sudah lewat jauh melebihi yang wajar untuk status pending. */
  lewatBatasTunggu: boolean;
}): KeputusanRekonsiliasi {
  const { httpStatus, body, serverKey, orderId, expectedAmount, lewatBatasTunggu } = input;
  const data = body && typeof body === 'object' ? (body as Record<string, unknown>) : null;

  // Midtrans menjawab transaksi yang tidak ada dengan HTTP 404 pada sebagian
  // versi API, dan dengan HTTP 200 berisi status_code "404" pada yang lain.
  if (httpStatus === 404 || data?.status_code === '404') return 'gagal';
  if (httpStatus < 200 || httpStatus >= 300 || !data) return 'biarkan';
  if (data.order_id !== orderId) return 'biarkan';

  const outcome = classifyTransaction(
    typeof data.transaction_status === 'string' ? data.transaction_status : '',
    typeof data.fraud_status === 'string' ? data.fraud_status : ''
  );

  if (outcome === 'paid') {
    const sah =
      isValidSignature(data as MidtransNotification, serverKey) &&
      isExpectedAmount(data.gross_amount, expectedAmount);
    return sah ? 'lunas' : 'biarkan';
  }
  if (outcome === 'failed') return 'gagal';
  return lewatBatasTunggu ? 'gagal' : 'biarkan';
}
