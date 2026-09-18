import crypto from 'node:crypto';
import { getCourseBySlug } from './courses';
import { folderDriveKelas } from './courseDrive';
import { sendCourseAccessEmail, sendDriveGrantFailureAlert } from './email';
import { sendFonnteMessage } from './fonnte';
import { oneLine } from './formInput';
import { grantDriveAccess } from './googleDrive';
import { alertOps, kabarOps } from './opsAlert';
import {
  hasOpenFailure,
  klaimPengiriman,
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
  cariKelas: (slug) => {
    const kelas = getCourseBySlug(slug);
    const driveFileId = folderDriveKelas(slug);
    return kelas && driveFileId ? { driveFileId, isEbook: kelas.isEbook } : undefined;
  },
  beriAksesDrive: grantDriveAccess,
  tandaiDriveDiberikan: markDriveGranted,
  kirimEmailAkses: sendCourseAccessEmail,
  tandaiEmailTerkirim: markAccessEmailSent,
  kegagalanTerbuka: hasOpenFailure,
  catatKegagalan: recordFailedGrant,
  kabariAdmin: async (laporan) => {
    // Grup tim dikabari lebih dulu dan tanpa menunggu: email alert di bawah
    // justru ikut mati kalau yang gagal adalah Resend itu sendiri (aksi
    // 'email'). Kuncinya per jenis aksi, bukan per order, supaya Drive API yang
    // sedang menolak semua orang menjadi satu pesan per jam, bukan satu per
    // pembeli. Email pembeli sengaja tidak ikut; detailnya di failed_grants.
    alertOps(
      `pengiriman-gagal:${laporan.action}`,
      `Pengiriman e-course GAGAL (${laporan.action}) untuk order ${laporan.orderId}: ` +
        `${oneLine(laporan.errorMessage)}. Cron mengulangnya; detail di tabel failed_grants.`
    );
    await sendDriveGrantFailureAlert(laporan);
  },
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
  // Versi grup tim dari kabar di atas, tanpa nama, email, dan nomor pembeli
  // (lihat kepala opsAlert.ts). WhatsApp admin tetap yang memegang detailnya.
  kabarOps(
    `Order e-course lunas: ${oneLine(order.courseTitle) || '-'}, ` +
      `Rp ${order.amount.toLocaleString('id-ID')} (order ${order.orderId}).`
  );

  return lengkapiPengiriman(
    { ...order, accessToken, accessEmailSentAt: null, driveGrantedAt: null },
    depsPengiriman
  );
}

/**
 * Mengulang langkah pengiriman yang belum tercatat, untuk webhook susulan dan
 * sapuan cron. markOrderPaid() sudah memegang klaim untuk pengiriman pertama;
 * yang ini harus mengambilnya sendiri supaya dua penyusul tidak mengirim email
 * akses yang sama pada detik yang sama.
 *
 * `null` berarti ada pemanggil lain yang sedang memegang klaimnya. Tidak pernah
 * melempar: klaim yang gagal dibaca cukup dicoba lagi oleh sapuan berikutnya.
 */
export async function susulPengiriman(order: Order): Promise<HasilPengiriman | null> {
  let dapat: boolean;
  try {
    dapat = await klaimPengiriman(order.orderId);
  } catch (err) {
    console.error(`Gagal mengklaim pengiriman order ${order.orderId}:`, err);
    return null;
  }
  if (!dapat) return null;
  return lengkapiPengiriman(order, depsPengiriman);
}
