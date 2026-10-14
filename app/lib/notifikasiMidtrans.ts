/**
 * Seluruh urutan penanganan satu notifikasi Midtrans, tanpa Next, Supabase,
 * Drive, maupun Resend.
 *
 * Kenapa dipisah dari route. midtransWebhook.ts sudah memuat keputusan-keputusan
 * kecilnya (tanda tangan, nominal, pemetaan status), tapi URUTAN keputusan itu
 * dijalankan dulu duduk di route handler dan tidak dijaga satu test pun. Padahal
 * urutan itulah yang pernah salah dan mahal: 200 untuk kegagalan sementara
 * membuat notifikasi lunas hilang selamanya, dan pemeriksaan status lunas yang
 * datang sebelum pencatatan refund membuat chargeback tidak tercatat. Route kini
 * cuma membaca body dan menyerahkan efek sampingnya lewat `deps`, pola yang sama
 * dengan pengirimanPesanan.ts.
 *
 * Aturan balasan: non-2xx untuk semua kegagalan yang terjadi SEBELUM keputusan
 * tercatat di database (Midtrans hanya mengulang notifikasi yang dibalas
 * non-2xx), 200 sesudahnya.
 */

// Ekstensi .ts, alasan yang sama seperti di sheetWebhook.ts: berkas ini dimuat
// langsung oleh type stripping bawaan Node saat `pnpm test`.
import {
  classifyTransaction,
  isExpectedAmount,
  isValidSignature,
  putuskanPembatalanLunas,
  type MidtransNotification,
} from './midtransWebhook.ts';

/** Ruas order yang dibaca penanganan notifikasi. */
export interface OrderNotifikasi {
  orderId: string;
  status: 'pending' | 'paid' | 'failed';
  amount: number;
  paidAt: string | null;
  accessExpiresAt: string | null;
}

export interface DepsNotifikasi<O extends OrderNotifikasi> {
  ambilOrder(orderId: string): Promise<O | null>;
  /** Melempar hanya kalau penandaan lunasnya sendiri gagal. */
  tandaiLunasLaluKirim(order: O): Promise<unknown>;
  tandaiGagal(orderId: string): Promise<void>;
  klaimNotifikasiPending(orderId: string): Promise<boolean>;
  kirimEmailPending(order: O): Promise<void>;
  /** Mengulang langkah pengiriman yang belum tercatat. Tidak pernah melempar. */
  susulPengiriman(order: O): Promise<void>;
  /** Refund penuh: memotong masa akses. true kalau panggilan ini yang memotongnya. */
  akhiriAksesKarenaRefund(orderId: string): Promise<boolean>;
  /** Refund sebagian: mencatat sekali. true kalau panggilan ini yang mencatatnya. */
  catatRefundSebagian(orderId: string): Promise<boolean>;
  kabariAdmin(pesan: string): Promise<void>;
  log(pesan: string, err?: unknown): void;
  sekarang(): number;
}

export interface BalasanNotifikasi {
  status: 200 | 401 | 503;
  /** Untuk test dan log; tidak dikirim ke Midtrans. */
  alasan: string;
}

/** Order yang lunas kurang dari ini masih dianggap sedang dikirim handler lain. */
export const JEDA_SUSULAN_MS = 2 * 60 * 1000;

const diterima = (alasan: string): BalasanNotifikasi => ({ status: 200, alasan });

function cobaLagi<O extends OrderNotifikasi>(
  deps: DepsNotifikasi<O>,
  alasan: string,
  err?: unknown
): BalasanNotifikasi {
  deps.log(`Midtrans webhook: ${alasan}. Dibalas 503 supaya Midtrans mengulang.`, err);
  return { status: 503, alasan };
}

function teks(nilai: unknown): string {
  return typeof nilai === 'string' ? nilai : '';
}

export async function tanganiNotifikasi<O extends OrderNotifikasi>(
  payload: MidtransNotification,
  serverKey: string | undefined,
  deps: DepsNotifikasi<O>
): Promise<BalasanNotifikasi> {
  if (!serverKey) {
    // Env yang kosong adalah salah konfigurasi yang dibetulkan manusia, dan
    // notifikasi yang dibalas 503 sementara itu masih diulang Midtrans.
    return cobaLagi(deps, 'MIDTRANS_SERVER_KEY belum dikonfigurasi');
  }

  if (!isValidSignature(payload, serverKey)) {
    deps.log(`Midtrans webhook: signature tidak valid, notifikasi ditolak. ${String(payload.order_id)}`);
    return { status: 401, alasan: 'signature tidak valid' };
  }

  const orderId = payload.order_id as string;
  const transactionStatus = teks(payload.transaction_status);

  let order: O | null;
  try {
    order = await deps.ambilOrder(orderId);
  } catch (err) {
    return cobaLagi(deps, `gagal membaca order ${orderId}`, err);
  }
  if (!order) {
    // Permanen, bukan sementara: mengulangnya tidak akan membuat order muncul.
    deps.log(`Midtrans webhook: order ${orderId} tidak ditemukan di storage.`);
    return diterima('order tidak ditemukan');
  }

  // Diperiksa SEBELUM cabang lunas di bawah, karena justru order lunaslah yang
  // bisa di-refund, dan cabang itu berhenti tanpa melihat status transaksinya.
  const pembatalan = putuskanPembatalanLunas(transactionStatus);
  if (pembatalan) {
    if (order.status !== 'paid') {
      // Tidak mungkin terjadi di alur normal. Dijawab 200 dan dicatat, bukan
      // dibiarkan jatuh ke cabang pending yang akan mengirim email "selesaikan
      // pembayaran" untuk transaksi yang uangnya justru dikembalikan.
      deps.log(`Midtrans webhook: ${transactionStatus} untuk order ${orderId} yang berstatus ${order.status}, diabaikan.`);
      return diterima('pembatalan untuk order yang tidak lunas');
    }

    let baru: boolean;
    try {
      baru =
        pembatalan === 'cabut'
          ? await deps.akhiriAksesKarenaRefund(orderId)
          : await deps.catatRefundSebagian(orderId);
    } catch (err) {
      return cobaLagi(deps, `gagal mencatat ${transactionStatus} untuk order ${orderId}`, err);
    }

    // Hanya pada pencatatan pertama: Midtrans mengulang notifikasi yang sama.
    if (baru) {
      const pesan =
        pembatalan === 'cabut'
          ? `*Refund/Chargeback E-Course*\n\nOrder ID: ${orderId}\nStatus: ${transactionStatus}\n\n` +
            `Masa akses sudah diakhiri. Izin Drive dicabut cron revoke berikutnya.`
          : `*Refund/Chargeback Sebagian E-Course*\n\nOrder ID: ${orderId}\nStatus: ${transactionStatus}\n\n` +
            `Akses TIDAK dicabut otomatis. Putuskan manual apakah perlu dicabut.`;
      await deps
        .kabariAdmin(pesan)
        .catch((err) => deps.log(`Gagal mengabari admin soal ${transactionStatus} order ${orderId}:`, err));
    }
    return diterima(pembatalan === 'cabut' ? 'akses diakhiri karena refund' : 'refund sebagian dicatat');
  }

  // Midtrans bisa mengirim ulang notifikasi yang sama. Tidak ada yang ditandai
  // ulang, tapi langkah pengiriman yang belum tercatat diselesaikan di sini.
  if (order.status === 'paid') {
    const sekarang = deps.sekarang();
    // Baru saja lunas berarti handler yang menandainya kemungkinan besar masih
    // mengirim; menyusulinya sekarang cuma menggandakan email akses.
    const umurLunasMs = order.paidAt ? sekarang - new Date(order.paidAt).getTime() : Infinity;
    // Akses yang sudah berakhir (refund penuh, atau kedaluwarsa) tidak dikirim
    // ulang: izin Drive yang diberikan sekarang akan hidup lagi sampai cron
    // revoke berikutnya.
    const aksesBerakhir =
      order.accessExpiresAt !== null && new Date(order.accessExpiresAt).getTime() < sekarang;
    if (umurLunasMs > JEDA_SUSULAN_MS && !aksesBerakhir) {
      await deps.susulPengiriman(order);
      return diterima('sudah lunas, pengiriman disusul');
    }
    return diterima('sudah lunas');
  }

  const outcome = classifyTransaction(transactionStatus, teks(payload.fraud_status));

  if (outcome === 'paid') {
    // Gerbang terakhir sebelum materi lepas dari tangan kita: notifikasinya
    // harus untuk nominal yang memang ditagih order ini. Sengaja dibiarkan
    // 'pending', bukan 'failed': nominal yang tidak cocok adalah anomali untuk
    // diperiksa manusia, bukan pembeli yang perlu diberi tahu pembayarannya batal.
    if (!isExpectedAmount(payload.gross_amount, order.amount)) {
      deps.log(
        `Midtrans webhook: nominal tidak cocok untuk order ${orderId}. ` +
          `Notifikasi ${String(payload.gross_amount)}, seharusnya ${order.amount}. ` +
          `Akses TIDAK diberikan, order dibiarkan pending untuk diperiksa manual.`
      );
      // "Diperiksa manual" butuh orang yang tahu ada yang perlu diperiksa. Sebelumnya
      // kabarnya cuma di log Passenger, dan cron expire-pending juga membiarkan order
      // ini tanpa suara setiap jam, jadi pembeli yang sudah membayar bisa menunggu
      // aksesnya tanpa ada yang sadar. Kabar Telegram-nya dikirim route.
      await deps
        .kabariAdmin(
          `*Nominal Pembayaran Tidak Cocok*\n\nOrder ID: ${orderId}\n` +
            `Dibayar: ${String(payload.gross_amount)}\nTagihan: ${order.amount}\n\n` +
            `Akses BELUM diberikan. Cek transaksinya di dashboard Midtrans, lalu putuskan manual.`
        )
        .catch((err) => deps.log(`Gagal mengabari admin soal nominal order ${orderId}:`, err));
      return diterima('nominal tidak cocok');
    }

    try {
      await deps.tandaiLunasLaluKirim(order);
    } catch (err) {
      return cobaLagi(deps, `gagal menandai order ${orderId} lunas`, err);
    }
    return diterima('lunas');
  }

  if (outcome === 'failed') {
    try {
      await deps.tandaiGagal(orderId);
    } catch (err) {
      return cobaLagi(deps, `gagal menandai order ${orderId} gagal`, err);
    }
    return diterima('gagal');
  }

  // Pending (atau capture+challenge): status tetap "pending". Midtrans mengirim
  // ini begitu pembeli memilih channel dan VA-nya terbit, yaitu saat pertama
  // tautan lanjutkan-pembayaran ada gunanya, jadi dikirim sekarang, tepat sekali.
  // Tetap 200 walau gagal: yang hilang cuma pengingat, bukan uang.
  const kirimPengingat = await deps.klaimNotifikasiPending(orderId).catch((err) => {
    deps.log(`Gagal klaim notifikasi pending untuk order ${orderId}:`, err);
    return false;
  });
  if (kirimPengingat) {
    await deps
      .kirimEmailPending(order)
      .catch((err) => deps.log(`Gagal mengirim email pembayaran tertunda untuk order ${orderId}:`, err));
  }
  return diterima('pending');
}
