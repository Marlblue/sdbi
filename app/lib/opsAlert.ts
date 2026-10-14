/**
 * Kabar operasional ke grup tim lewat satu webhook (OPS_ALERT_WEBHOOK_URL),
 * biasanya bot Telegram.
 *
 * Kenapa perlu ada padahal WhatsApp admin (Fonnte) dan email (Resend) sudah
 * dipakai. Keduanya justru termasuk yang sedang dilaporkan: saldo Fonnte habis
 * atau kunci Resend dicabut membuat kabar kegagalannya ikut hilang lewat jalur
 * yang sama. Dan sisanya (webhook Midtrans dibalas 503, cron yang gagal
 * menyapu) sebelumnya cuma tercatat di log Passenger yang baru terbaca kalau
 * seseorang sengaja membukanya lewat cPanel. Kosong berarti fitur ini mati dan
 * yang tersisa cuma jalur lama, sama seperti sebelumnya.
 *
 * Bentuk body-nya diterima tiga layanan tanpa perlu dibedakan di kode:
 *   - Telegram: https://api.telegram.org/bot<token>/sendMessage?chat_id=<id>
 *     (membaca `text`)
 *   - Slack incoming webhook (membaca `text`)
 *   - Discord webhook (membaca `content`)
 * Field yang tidak dikenali masing-masing layanan diabaikan.
 *
 * Isinya TIDAK PERNAH memuat nama, email, atau nomor WhatsApp pembeli maupun
 * pendaftar. Grup Telegram adalah layanan pihak ketiga dan anggotanya bisa
 * berganti; yang butuh detail membuka Supabase, sheet, atau WhatsApp admin.
 * Order ID boleh ikut karena tidak mengenali siapa pun dan tidak membuka apa pun
 * (tautan akses memakai token terpisah).
 *
 * Tanpa impor Next/Supabase supaya bisa diuji langsung dari tests/.
 */

/**
 * Jarak minimal antara dua peringatan dengan kunci yang sama.
 *
 * Kegagalan seperti Drive API yang menolak atau Supabase yang tidak terjawab
 * bertahan sampai diperbaiki, dan setiap webhook atau sapuan mengulanginya.
 * Satu pesan per jam per jenis masalah cukup untuk diketahui tanpa membuat
 * grupnya dibisukan orang, termasuk untuk kabar yang penting.
 */
export const ALERT_INTERVAL_MS = 60 * 60 * 1000;

/** Batas tunggu webhook. Kabar tidak boleh ikut menahan balasan ke Midtrans atau pengunjung. */
const WEBHOOK_TIMEOUT_MS = 5_000;

/**
 * Telegram menolak teks di atas 4096 karakter. Pesan galat dari SDK bisa
 * panjang tak terduga, dan pesan yang ditolak lebih buruk daripada yang terpotong.
 */
const MAX_TEXT_LENGTH = 3500;

const EMAIL_LIKE = /[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[^\s@<>()"',;:]+/g;

/**
 * Kuncinya dibentuk dari jenis masalah di kode (belasan kombinasi), bukan dari
 * data pengunjung, jadi peta ini tidak tumbuh mengikuti lalu lintas.
 */
const lastSent = new Map<string, number>();

/**
 * Mengirim satu pesan ke webhook, tanpa menunggu dan tanpa pernah melempar.
 *
 * Proses Node di cPanel persisten, jadi fetch yang berjalan setelah respons
 * terkirim tetap selesai.
 *
 * `next dev` sengaja tidak mengirim apa pun: .env.local di laptop bisa berisi
 * webhook yang sama dengan produksi, dan tanpa pengecualian ini setiap uji coba
 * checkout sandbox ikut masuk ke grup sebagai order lunas.
 */
function postToWebhook(text: string): boolean {
  const url = process.env.OPS_ALERT_WEBHOOK_URL;
  if (!url || process.env.NODE_ENV === 'development') return false;

  // Pemanggil sudah tidak menyertakan data pembeli, tapi pesan galat dari SDK
  // pihak ketiga ikut diteruskan apa adanya, dan Drive API menyebut alamat
  // email penerima izin di sebagian galatnya. Disaring di satu titik ini supaya
  // tidak bergantung pada setiap pemanggil ingat melakukannya.
  const full = `[sekolahdigitalbisnis.com] ${text}`.replace(EMAIL_LIKE, '[email]');
  const body = full.length > MAX_TEXT_LENGTH ? `${full.slice(0, MAX_TEXT_LENGTH)}...` : full;
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: body, content: body }),
    signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
  })
    .then((response) => {
      if (!response.ok) {
        console.error(`[opsAlert] webhook membalas HTTP ${response.status}, kabar tidak terkirim`);
      }
    })
    .catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : 'network error';
      console.error(`[opsAlert] webhook tidak bisa dihubungi: ${reason}`);
    });

  return true;
}

/**
 * Peringatan masalah, paling sering sekali per ALERT_INTERVAL_MS per kunci.
 * Mengembalikan true kalau pengiriman dimulai.
 */
export function alertOps(key: string, message: string, now: number = Date.now()): boolean {
  const previous = lastSent.get(key);
  if (previous !== undefined && now - previous < ALERT_INTERVAL_MS) return false;
  if (!postToWebhook(message)) return false;

  lastSent.set(key, now);
  return true;
}

/**
 * Kabar kejadian yang memang layak satu pesan per kejadian, seperti order lunas.
 *
 * Tanpa jeda per kunci, karena setiap kejadiannya berbeda. Yang menahan
 * banjirnya adalah sumbernya sendiri: order lunas hanya lahir dari uang yang
 * benar-benar diterima Midtrans, bukan dari formulir publik.
 */
export function kabarOps(message: string): boolean {
  return postToWebhook(message);
}

/**
 * Pagu kabar lead baru, lintas semua formulir. Berbeda dengan order lunas,
 * lead lahir dari formulir publik, jadi banjir kiriman palsu tidak boleh ikut
 * membanjiri grup (Telegram juga membatasi sekitar dua puluh pesan per menit).
 * Tiga puluh per jam jauh di atas lead yang wajar; melewatinya dikabarkan sekali.
 */
export const LEAD_NOTIFY_CAP = { windowMs: 60 * 60 * 1000, max: 30 };

let leadTimes: number[] = [];

/**
 * Kabar "Lead baru" ke grup, sama seperti nawwaf_friends dan kalih-signature.
 * Sengaja hanya jenis formulirnya: nama, nomor, dan email pengisi tidak boleh
 * keluar ke Telegram. Datanya tetap dikirim lewat WhatsApp admin dan sheet.
 */
export function kabarLeadBaru(
  jenis: string,
  sheetError: string | null = null,
  now: number = Date.now()
): boolean {
  leadTimes = leadTimes.filter((time) => now - time < LEAD_NOTIFY_CAP.windowMs);
  if (leadTimes.length >= LEAD_NOTIFY_CAP.max) {
    alertOps(
      'kabar-lead-dijeda',
      `Lebih dari ${LEAD_NOTIFY_CAP.max} lead dalam satu jam, kabar lead dijeda sementara. ` +
        'Kalau tidak sedang ada kampanye, periksa spreadsheet: bisa jadi banjir kiriman palsu.',
      now
    );
    return false;
  }

  const tempat = sheetError
    ? 'BELUM masuk spreadsheet, datanya ada di WhatsApp admin atau email.'
    : 'Detailnya di spreadsheet.';
  if (!postToWebhook(`Lead baru: ${jenis}. ${tempat}`)) return false;

  leadTimes.push(now);
  return true;
}

/** Hanya untuk tes: melupakan semua riwayat kiriman. */
export function resetOpsAlertsForTest(): void {
  lastSent.clear();
  leadTimes = [];
}
