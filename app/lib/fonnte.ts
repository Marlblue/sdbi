// Ekstensi .ts ditulis supaya bisa dimuat type stripping Node saat `pnpm test`.
import { SUPPORT_WHATSAPP_NUMBER } from './support.ts';
import { isRateLimited } from './rateLimit.ts';

/** Supaya peringatan fallback di bawah cuma sekali per proses, bukan per lead. */
let sudahMemperingatkanTarget = false;

/**
 * Nomor admin tujuan notifikasi lead dan pendaftaran. Fallback ke nomor support supaya
 * notifikasi tidak hilang, tapi pemakaiannya dicatat ke log, karena kalau tidak, FONNTE_TARGET
 * yang lupa diisi di cPanel tidak akan pernah ketahuan.
 *
 * Dibaca saat mengirim, bukan saat modul dimuat: di level modul peringatannya ikut menyala di
 * setiap test dan build CI (tempat env ini memang tidak ada), dan peringatan yang selalu
 * muncul berhenti dipercaya.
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

  // Di luar rentang seluler Indonesia hampir pasti sel yang salah isi; jangan bakar kuota Fonnte.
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
  // Dilempar, bukan `return` diam-diam: di blast tiket dan sertifikat, `return` terbaca berhasil,
  // barisnya distempel "Terkirim", dan pesertanya tidak pernah masuk antrean kirim ulang.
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
    // Blast mengirim berurutan, jadi satu panggilan macet menahan sisanya sampai timeout bawaan
    // (~5 menit). Lewat batas = gagal, masuk antrean ulang. Longgar karena Fonnte ikut mengunduh
    // gambar QR sebelum menjawab.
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
 * Batas notifikasi lead untuk SELURUH pengunjung, bukan per IP, karena batas per IP bisa
 * dilewati dengan berganti alamat dan setiap kiriman memakai kuota Fonnte yang sama dengan blast
 * tiket. Jauh di atas lead sungguhan, jadi yang tertahan cuma banjir.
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
