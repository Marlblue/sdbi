/**
 * Pengiriman barang untuk order yang sudah lunas: izin Drive dan email tautan
 * akses.
 *
 * Kenapa berdiri sendiri. Dulu seluruh urutannya duduk di route webhook, dan
 * `status = 'paid'` dipakai sekaligus sebagai bukti bahwa semuanya sudah
 * terkirim. Proses yang mati di antara penandaan lunas dan pengiriman
 * meninggalkan pembeli yang sudah membayar tanpa akses, dan notifikasi ulang
 * Midtrans berhenti di pemeriksaan status tanpa mengulang apa pun. Sekarang
 * setiap langkah punya penanda selesai sendiri (lihat migration 0009), dan
 * fungsi ini cuma mengerjakan yang penandanya masih kosong, jadi aman dipanggil
 * berulang dari webhook maupun dari sapuan cron.
 *
 * Murni: semua efek samping datang lewat `deps`, supaya urutan dan jalur
 * gagalnya bisa diuji langsung. Pola yang sama seperti midtransWebhook.ts.
 */

import { oneLine } from './formInput.ts';

/**
 * Nilai `drive_file_id` untuk kegagalan yang penyebabnya justru tidak adanya
 * folder tujuan: order yang slug-nya sudah tidak ada di katalog courses.ts.
 *
 * Kolomnya not null dan tidak ada ID yang jujur bisa ditulis di sana, jadi yang
 * ditulis adalah keterangannya. Satu konstanta yang dibagi webhook dan cron
 * pencabutan supaya laporan failed_grants bisa disaring dengan satu nilai.
 */
export const SLUG_TIDAK_DIKENAL = '(slug tidak dikenal)';

export type AksiKegagalan = 'grant' | 'revoke' | 'email';

/** Ruas order yang dibaca pengiriman. */
export interface OrderUntukPengiriman {
  orderId: string;
  slug: string;
  courseTitle: string;
  customerEmail: string;
  accessToken: string | null;
  accessEmailSentAt: string | null;
  driveGrantedAt: string | null;
}

export interface LaporanKegagalan {
  orderId: string;
  customerEmail: string;
  courseTitle: string;
  driveFileId: string;
  action: AksiKegagalan;
  errorMessage: string;
}

export interface DepsPengiriman {
  cariKelas(slug: string): { driveFileId: string; isEbook?: boolean } | undefined;
  /** Mengembalikan id izin dari Drive kalau ada. Melempar kalau gagal. */
  beriAksesDrive(driveFileId: string, email: string): Promise<string | null>;
  tandaiDriveDiberikan(orderId: string, permissionId: string | null): Promise<void>;
  /** Melempar kalau email tidak terkirim. */
  kirimEmailAkses(input: {
    to: string;
    courseTitle: string;
    accessToken: string;
    isEbook?: boolean;
  }): Promise<void>;
  tandaiEmailTerkirim(orderId: string): Promise<void>;
  /** Sudah ada kegagalan belum-selesai untuk order dan aksi yang sama. */
  kegagalanTerbuka(orderId: string, action: AksiKegagalan): Promise<boolean>;
  catatKegagalan(laporan: LaporanKegagalan): Promise<void>;
  kabariAdmin(laporan: LaporanKegagalan): Promise<void>;
}

export type HasilLangkah = 'sudah' | 'terkirim' | 'gagal';

export interface HasilPengiriman {
  drive: HasilLangkah;
  email: HasilLangkah;
}

function pesanGalat(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * Mencatat satu kegagalan pengiriman ke failed_grants dan mengabari admin.
 *
 * Hanya kalau belum ada catatan terbuka untuk order dan aksi yang sama. Fungsi
 * ini dipanggil ulang tiap jam oleh sapuan cron, dan tanpa pemeriksaan itu satu
 * folder yang izinnya salah menghasilkan satu baris dan satu email alert per
 * jam sampai ada yang membereskannya.
 *
 * Tidak pernah melempar: pencatatan yang gagal tidak boleh membatalkan langkah
 * pengiriman lain yang masih bisa jalan.
 */
export async function laporkanKegagalan(
  laporan: LaporanKegagalan,
  deps: Pick<DepsPengiriman, 'kegagalanTerbuka' | 'catatKegagalan' | 'kabariAdmin'>
): Promise<void> {
  const sudahTercatat = await deps
    .kegagalanTerbuka(laporan.orderId, laporan.action)
    .catch(() => false);
  if (sudahTercatat) return;

  await deps
    .catatKegagalan(laporan)
    .catch((err) => console.error('Gagal mencatat failed_grants:', err));
  await deps
    .kabariAdmin(laporan)
    .catch((err) => console.error('Gagal mengirim alert admin:', err));
}

/**
 * Mengerjakan setiap langkah pengiriman yang belum tercatat selesai.
 *
 * Drive didahulukan daripada email: tautan di email membuka folder Drive, jadi
 * pembeli yang langsung mengkliknya harus sudah punya izinnya.
 *
 * Tidak pernah melempar. Yang gagal dicatat dan penandanya dibiarkan kosong,
 * sehingga sapuan berikutnya mencoba lagi.
 */
export async function lengkapiPengiriman(
  order: OrderUntukPengiriman,
  deps: DepsPengiriman
): Promise<HasilPengiriman> {
  const kelas = deps.cariKelas(order.slug);
  const dasarLaporan = {
    orderId: order.orderId,
    customerEmail: order.customerEmail,
    courseTitle: order.courseTitle,
    driveFileId: kelas?.driveFileId ?? SLUG_TIDAK_DIKENAL,
  };
  const hasil: HasilPengiriman = { drive: 'sudah', email: 'sudah' };

  if (!order.driveGrantedAt) {
    if (!kelas) {
      // Slug bisa hilang dari katalog karena kelas ditarik atau slug-nya diubah
      // sementara order lama masih pending, dan itu justru saat catatannya
      // paling dibutuhkan.
      hasil.drive = 'gagal';
      await laporkanKegagalan(
        {
          ...dasarLaporan,
          action: 'grant',
          errorMessage: `Slug "${order.slug}" tidak ada di katalog courses.ts atau folder Drive-nya belum didaftarkan di courseDrive.ts, akses Drive tidak bisa diberikan.`,
        },
        deps
      );
    } else {
      let permissionId: string | null = null;
      let diberikan = false;
      try {
        permissionId = await deps.beriAksesDrive(kelas.driveFileId, order.customerEmail);
        diberikan = true;
      } catch (err) {
        hasil.drive = 'gagal';
        await laporkanKegagalan(
          { ...dasarLaporan, action: 'grant', errorMessage: pesanGalat(err) },
          deps
        );
      }
      if (diberikan) {
        hasil.drive = 'terkirim';
        // Izinnya sudah ada di Drive walau penandanya gagal ditulis. Mengulang
        // grant tidak merugikan siapa pun (Drive mengembalikan izin yang sama),
        // jadi ini cukup dicatat ke log.
        await deps
          .tandaiDriveDiberikan(order.orderId, permissionId)
          .catch((err) => console.error(`Gagal menandai drive_granted_at ${order.orderId}:`, err));
      }
    }
  }

  if (!order.accessEmailSentAt) {
    if (!order.accessToken) {
      hasil.email = 'gagal';
      await laporkanKegagalan(
        { ...dasarLaporan, action: 'email', errorMessage: 'Order lunas tanpa access_token.' },
        deps
      );
    } else {
      let terkirim = false;
      try {
        await deps.kirimEmailAkses({
          to: order.customerEmail,
          courseTitle: order.courseTitle,
          accessToken: order.accessToken,
          isEbook: kelas?.isEbook,
        });
        terkirim = true;
      } catch (err) {
        hasil.email = 'gagal';
        await laporkanKegagalan(
          { ...dasarLaporan, action: 'email', errorMessage: pesanGalat(err) },
          deps
        );
      }
      if (terkirim) {
        hasil.email = 'terkirim';
        // Kalau penanda ini gagal ditulis, sapuan berikutnya mengirim email
        // yang sama sekali lagi. Dua email tautan akses lebih murah daripada
        // nol, jadi tidak ada upaya menahannya di sini.
        await deps
          .tandaiEmailTerkirim(order.orderId)
          .catch((err) => console.error(`Gagal menandai access_email_sent_at ${order.orderId}:`, err));
      }
    }
  }

  return hasil;
}

/** Ruas order yang dibaca saat order baru saja lunas. */
export interface OrderLunas extends OrderUntukPengiriman {
  customerName: string;
  customerPhone: string;
  amount: number;
}

export interface DepsLunas {
  buatTokenAkses(): string;
  /**
   * true kalau pemanggil INI yang memindahkan order ke lunas. Melempar kalau
   * penandaannya gagal, dan lemparan itu harus sampai ke pemanggil.
   */
  tandaiLunas(orderId: string, accessToken: string): Promise<boolean>;
  /** Mengambil hak mengirim ulang; false kalau pemanggil lain sedang memegangnya. */
  klaimPengiriman(orderId: string): Promise<boolean>;
  kirimWhatsappAdmin(pesan: string): Promise<unknown>;
  kabarTim(pesan: string): void;
}

/**
 * Kabar ke nomor admin. Setiap isian diruntuhkan jadi satu baris karena nama
 * datang dari formulir checkout, dan satu baris baru di sana cukup untuk
 * memalsukan blok pesan kedua.
 */
export function pesanOrderLunas(order: OrderLunas): string {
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
 * Versi grup tim dari kabar di atas, tanpa nama, email, dan nomor pembeli
 * (lihat kepala opsAlert.ts). WhatsApp admin tetap yang memegang detailnya.
 */
export function kabarTimOrderLunas(order: OrderLunas): string {
  return (
    `Order e-course lunas: ${oneLine(order.courseTitle) || '-'}, ` +
    `Rp ${order.amount.toLocaleString('id-ID')} (order ${order.orderId}).`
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
 * pemanggil itulah yang sedang mengirim. Yang kalah tidak boleh ikut mengabari
 * atau mengirim, atau webhook dan cron yang datang bersamaan menghasilkan dua
 * kabar lunas dan dua email akses dengan token berbeda.
 */
export async function lunasLaluKirim(
  order: OrderLunas,
  deps: DepsPengiriman & DepsLunas
): Promise<HasilPengiriman | null> {
  const accessToken = deps.buatTokenAkses();
  const berpindah = await deps.tandaiLunas(order.orderId, accessToken);
  if (!berpindah) return null;

  deps
    .kirimWhatsappAdmin(pesanOrderLunas(order))
    .catch((err) => console.error(`Gagal mengirim notifikasi Fonnte untuk order ${order.orderId}:`, err));
  deps.kabarTim(kabarTimOrderLunas(order));

  return lengkapiPengiriman(
    { ...order, accessToken, accessEmailSentAt: null, driveGrantedAt: null },
    deps
  );
}

/**
 * Mengulang langkah pengiriman yang belum tercatat, untuk webhook susulan dan
 * sapuan cron. tandaiLunas() sudah memegang klaim untuk pengiriman pertama;
 * yang ini harus mengambilnya sendiri supaya dua penyusul tidak mengirim email
 * akses yang sama pada detik yang sama.
 *
 * `null` berarti ada pemanggil lain yang sedang memegang klaimnya. Tidak pernah
 * melempar: klaim yang gagal dibaca cukup dicoba lagi oleh sapuan berikutnya.
 */
export async function susulKiriman(
  order: OrderUntukPengiriman,
  deps: DepsPengiriman & Pick<DepsLunas, 'klaimPengiriman'>
): Promise<HasilPengiriman | null> {
  let dapat: boolean;
  try {
    dapat = await deps.klaimPengiriman(order.orderId);
  } catch (err) {
    console.error(`Gagal mengklaim pengiriman order ${order.orderId}:`, err);
    return null;
  }
  if (!dapat) return null;
  return lengkapiPengiriman(order, deps);
}
