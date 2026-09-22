// Ekstensi .ts ikut ditulis supaya berkas ini tetap bisa dimuat oleh type
// stripping bawaan Node saat `pnpm test`, yang meresolusi impor relatif apa
// adanya. Alasan yang sama seperti di sheetWebhook.ts dan courses.ts.
import { SUPPORT_WHATSAPP_NUMBER } from './support.ts';
import { isRateLimited } from './rateLimit.ts';

/** Supaya peringatan fallback di bawah cuma sekali per proses, bukan per lead. */
let sudahMemperingatkanTarget = false;

/**
 * Nomor admin tujuan notifikasi lead dan pendaftaran.
 *
 * Fallback-nya sengaja dipertahankan supaya notifikasi tidak hilang begitu saja
 * kalau env-nya belum terisi, tapi pemakaiannya diteriakkan ke log. Tanpa itu,
 * FONNTE_TARGET yang lupa diisi di panel env cPanel berarti nama, nomor, dan
 * email tiap calon pembeli tetap terkirim ke nomor yang tertulis di berkas ini,
 * dan semuanya terlihat berjalan normal: persis kelas kegagalan senyap yang
 * jadi alasan /api/diag/config dibuat.
 *
 * Dibaca saat mau mengirim, bukan saat modul dimuat. Versi sebelumnya memeriksa
 * di level modul, jadi peringatannya ikut menyala di setiap `pnpm test` dan
 * setiap `next build` di CI, tempat FONNTE_TARGET memang tidak seharusnya ada:
 * ia rahasia sisi server yang cuma hidup di panel env cPanel, dan runner tidak
 * bisa membacanya. Yang rusak bukan sekadar log yang berisik. Peringatan yang
 * muncul di tiap deploy padahal produksi sehat akan berhenti dipercaya, dan itu
 * membatalkan satu-satunya alasan ia ditulis. Sudah terjadi sekali: barisnya
 * terbaca di log deploy dan sempat disangka panel cPanel-nya kosong.
 *
 * Yang membuat pemindahan ini aman: nilainya tidak pernah dibekukan saat build.
 * Next cuma menanam `NEXT_PUBLIC_*` ke dalam bundel, sedangkan yang ini tetap
 * jadi pembacaan `process.env` saat dijalankan, dan Passenger sudah menyuntikkan
 * panel cPanel sebelum Node hidup.
 */
export function nomorAdmin(): string {
  const target = process.env.FONNTE_TARGET;
  if (target) return target;

  if (!sudahMemperingatkanTarget) {
    sudahMemperingatkanTarget = true;
    console.error(
      `FONNTE_TARGET belum diset: notifikasi admin jatuh ke nomor bawaan ${SUPPORT_WHATSAPP_NUMBER}.`
    );
  }
  return SUPPORT_WHATSAPP_NUMBER;
}

/**
 * Nomor tujuan dari sheet ditulis manusia: ada yang "0812…", ada yang "+62 812…",
 * ada yang pakai tanda hubung. Fonnte hanya menerima format 62xxx tanpa pemisah.
 */
export function normalizeWhatsappNumber(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;

  let normalized = digits;
  if (normalized.startsWith('0')) normalized = `62${normalized.slice(1)}`;
  else if (normalized.startsWith('8')) normalized = `62${normalized}`;

  // Nomor seluler Indonesia yang sah ada di rentang ini setelah diberi kode 62;
  // di luar itu hampir pasti sel yang salah isi, dan mengirimnya cuma membakar
  // kuota Fonnte ke nomor asing.
  if (!normalized.startsWith('628') || normalized.length < 11 || normalized.length > 15) {
    return null;
  }
  return normalized;
}

const FONNTE_TIMEOUT_MS = 20 * 1000;

/**
 * Kirim satu pesan WhatsApp lewat Fonnte. `mediaUrl` diisi kalau pesannya perlu
 * membawa gambar (mis. QR e-tiket): Fonnte mengunduh sendiri URL itu, jadi URL-nya
 * harus bisa diakses publik tanpa login.
 */
export async function sendFonnteTo(
  target: string,
  message: string,
  mediaUrl?: string
): Promise<void> {
  const token = process.env.FONNTE_TOKEN;
  // Dilempar, bukan di-`return` diam-diam. Pemanggil yang cuma memberi kabar ke
  // admin sudah membungkus panggilan ini dengan .catch(), jadi buat mereka
  // hasilnya sama saja. Bedanya ada di blast tiket dan sertifikat: `return`
  // terbaca sebagai berhasil, lalu barisnya distempel "Terkirim" di sheet dan
  // peserta itu tidak pernah masuk antrean kirim ulang. Itu persis kegagalan
  // yang dicegah pemeriksaan `status: false` di bawah, cuma lewat pintu lain.
  if (!token) {
    throw new Error('FONNTE_TOKEN belum diset: notifikasi WhatsApp tidak terkirim.');
  }

  const body = new URLSearchParams({ target, message });
  if (mediaUrl) body.set('url', mediaUrl);

  const res = await fetch('https://api.fonnte.com/send', {
    method: 'POST',
    headers: {
      Authorization: token,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
    // Blast tiket dan sertifikat mengirim berurutan di dalam satu permintaan,
    // jadi satu panggilan yang macet menahan seluruh sisa potongan sampai
    // timeout bawaan undici (sekitar lima menit). Yang lewat batas dilempar
    // seperti kegagalan lain: barisnya tidak distempel dan masuk antrean ulang.
    // Longgar karena Fonnte ikut mengunduh gambar QR sebelum menjawab.
    signal: AbortSignal.timeout(FONNTE_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`Fonnte Error ${res.status}: ${await res.text()}`);
  }

  // Fonnte membalas 200 dengan {"status":false,...} kalau nomornya ditolak atau
  // saldo habis. Tanpa pemeriksaan ini, tiket yang tidak pernah sampai akan
  // tercatat "terkirim" di spreadsheet.
  const payload = (await res.json().catch(() => null)) as { status?: unknown; reason?: unknown } | null;
  if (payload && payload.status === false) {
    const reason = typeof payload.reason === 'string' ? payload.reason : 'tanpa keterangan';
    throw new Error(`Fonnte menolak kirim ke ${target}: ${reason}`);
  }
}

/** Notifikasi ke nomor admin, dipakai form pendaftaran & chat lead. */
export async function sendFonnteMessage(message: string): Promise<void> {
  return sendFonnteTo(nomorAdmin(), message);
}

/**
 * Batas notifikasi lead untuk SELURUH pengunjung, bukan per IP.
 *
 * Tiap formulir publik (lead SDBI, lead STS, pendaftaran bootcamp) sudah dibatasi
 * per IP, tapi batas itu habis dilewati dengan berganti alamat, dan setiap
 * kiriman yang lolos memakai kuota Fonnte yang sama dengan blast tiket dan
 * sertifikat. Angka ini jauh di atas lead sungguhan (hari tersibuk pun tidak
 * sampai belasan per sepuluh menit), jadi yang tertahan cuma banjir.
 */
const BATAS_NOTIFIKASI_LEAD = 30;
const JENDELA_NOTIFIKASI_LEAD_MS = 10 * 60 * 1000;

/**
 * sendFonnteMessage untuk formulir publik. Di atas batas global, pesannya tidak
 * dikirim dan cuma dicatat ke log: datanya tetap sudah tertulis di sheet.
 */
export async function kabariAdminLead(message: string): Promise<void> {
  if (isRateLimited('notifikasi-lead-global', BATAS_NOTIFIKASI_LEAD, JENDELA_NOTIFIKASI_LEAD_MS)) {
    console.error('Notifikasi lead melewati batas global; pesan WhatsApp tidak dikirim, data tetap di sheet.');
    return;
  }
  return sendFonnteMessage(message);
}
