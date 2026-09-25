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
  lunasLaluKirim,
  susulKiriman,
  type DepsLunas,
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

/** depsPengiriman ditambah langkah penandaan lunas. */
const depsLunas: DepsPengiriman & DepsLunas = {
  ...depsPengiriman,
  buatTokenAkses: () => crypto.randomBytes(24).toString('hex'),
  tandaiLunas: markOrderPaid,
  klaimPengiriman,
  kirimWhatsappAdmin: sendFonnteMessage,
  kabarTim: kabarOps,
};

/** Lihat lunasLaluKirim() di pengirimanPesanan.ts. */
export function tandaiLunasLaluKirim(order: Order): Promise<HasilPengiriman | null> {
  return lunasLaluKirim(order, depsLunas);
}

/** Lihat susulKiriman() di pengirimanPesanan.ts. */
export function susulPengiriman(order: Order): Promise<HasilPengiriman | null> {
  return susulKiriman(order, depsLunas);
}
