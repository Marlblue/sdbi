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
