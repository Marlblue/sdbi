import crypto from 'node:crypto';
import { getCourseBySlug } from './courses';
import { sendCourseAccessEmail, sendDriveGrantFailureAlert } from './email';
import { sendFonnteMessage } from './fonnte';
import { oneLine } from './formInput';
import { grantDriveAccess } from './googleDrive';
import {
  hasOpenFailure,
  markAccessEmailSent,
  markDriveGranted,
  markOrderPaid,
  recordFailedGrant,
  type Order,
} from './orders';
import {
  lengkapiPengiriman,
  type DepsPengiriman,
  type HasilPengiriman,
} from './pengirimanPesanan';

/**
 * Jalur "uang sudah diterima", dipakai bersama oleh webhook Midtrans dan sapuan
 * rekonsiliasi di cron. Keputusan apakah uangnya sah TIDAK diambil di sini;
 * itu tugas midtransWebhook.ts. Berkas ini cuma merangkai efek sampingnya.
 */

/** Efek samping sungguhan untuk lengkapiPengiriman(). */
export const depsPengiriman: DepsPengiriman = {
  cariKelas: (slug) => getCourseBySlug(slug),
  beriAksesDrive: grantDriveAccess,
  tandaiDriveDiberikan: markDriveGranted,
  kirimEmailAkses: sendCourseAccessEmail,
  tandaiEmailTerkirim: markAccessEmailSent,
  kegagalanTerbuka: hasOpenFailure,
  catatKegagalan: recordFailedGrant,
  kabariAdmin: sendDriveGrantFailureAlert,
};

/**
 * Kabar ke nomor admin. Setiap isian diruntuhkan jadi satu baris karena nama
 * datang dari formulir checkout, dan satu baris baru di sana cukup untuk
 * memalsukan blok pesan kedua.
 */
function pesanOrderLunas(order: Order): string {
  const f = (nilai: string) => oneLine(nilai) || '-';
  return (
    `*Order E-Course Lunas*\n\n` +
    `Kelas: ${f(order.courseTitle)}\n` +
    `Pembeli: ${f(order.customerName)}\n` +
    `Email: ${f(order.customerEmail)}\n` +
    `WhatsApp: ${f(order.customerPhone)}\n` +
    `Order ID: ${order.orderId}\n` +
    `Nominal: Rp ${order.amount.toLocaleString('id-ID')}`
  );
}

/**
 * Menandai order lunas lalu mengirim barangnya.
 *
 * Satu-satunya yang boleh melempar di sini adalah penandaan lunas itu sendiri:
 * selama itu gagal, belum ada yang tercatat, dan pemanggilnya harus membalas
 * non-2xx supaya Midtrans mengulang. Setelah barisnya lunas, kegagalan
 * pengiriman dicatat dan diulang cron, bukan dikembalikan ke Midtrans.
 *
 * `null` berarti pemanggil lain sudah lebih dulu menandainya lunas, dan
 * pemanggil itulah yang sedang mengirim.
 */
export async function tandaiLunasLaluKirim(order: Order): Promise<HasilPengiriman | null> {
  const accessToken = crypto.randomBytes(24).toString('hex');
  const didTransition = await markOrderPaid(order.orderId, accessToken);
  if (!didTransition) return null;

  sendFonnteMessage(pesanOrderLunas(order)).catch((err) =>
    console.error(`Gagal mengirim notifikasi Fonnte untuk order ${order.orderId}:`, err)
  );

  return lengkapiPengiriman(
    { ...order, accessToken, accessEmailSentAt: null, driveGrantedAt: null },
    depsPengiriman
  );
}
