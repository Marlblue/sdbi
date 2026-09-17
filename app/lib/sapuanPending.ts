/**
 * Isi sapuan per jam /api/cron/expire-pending, tanpa Next, Supabase, Drive,
 * maupun fetch.
 *
 * Keputusan per order sudah lama murni (putuskanRekonsiliasi), tapi cara
 * keputusan itu DITERAPKAN duduk di route dan tidak dijaga test: order mana
 * yang ditanyakan, apa yang terjadi kalau Midtrans tidak terjangkau untuk satu
 * order di tengah antrean, dan apakah satu tulisan yang gagal menahan sisanya.
 * Ketiganya adalah cara sebuah sapuan pemulih diam-diam berhenti memulihkan.
 *
 * Dua pekerjaan, keduanya menutup hal yang tidak bisa ditutup webhook sendiri:
 * 1. Rekonsiliasi: order pending yang jendela bayarnya lewat DITANYAKAN dulu ke
 *    Midtrans sebelum ditandai gagal.
 * 2. Pemulihan: order yang sudah ditandai gagal tapi masih baru ditanyakan
 *    ulang, karena Snap mengizinkan pembayaran ulang pada order yang sama
 *    setelah kartu pertama ditolak. Lihat sapuGagalBaru.
 * 3. Pengiriman tertunda: order lunas yang email aksesnya atau izin Drive-nya
 *    belum tercatat terkirim diulang di sini.
 */

// Ekstensi .ts, alasan yang sama seperti di sheetWebhook.ts.
import { putuskanRekonsiliasi } from './midtransWebhook.ts';
import { lewatBatasTungguPending } from './orderExpiry.ts';

/** Ruas order yang dibaca sapuan. */
export interface OrderSapuan {
  orderId: string;
  amount: number;
  paymentExpiresAt: string | null;
  createdAt: string;
}

export interface DepsSapuan<O extends OrderSapuan> {
  ambilPendingKedaluwarsa(now: Date): Promise<O[]>;
  /** Melempar hanya kalau Midtrans tidak terjangkau sama sekali. */
  tanyaStatus(orderId: string): Promise<{ httpStatus: number; body: unknown }>;
  /** true kalau panggilan ini yang menandainya gagal. */
  tandaiGagal(orderId: string): Promise<boolean>;
  tandaiLunasLaluKirim(order: O): Promise<unknown>;
  /** Order berstatus failed yang masih cukup baru untuk ternyata dibayar. */
  ambilGagalBaru(now: Date): Promise<O[]>;
  ambilLunasTertunda(now: Date): Promise<O[]>;
  /** null kalau pemanggil lain sedang memegang klaim pengirimannya. Tidak pernah melempar. */
  susulPengiriman(order: O): Promise<{ drive: string; email: string } | null>;
  log(pesan: string, err?: unknown): void;
}

export interface HasilSapuan {
  gagal: string[];
  lunas: string[];
  dibiarkan: string[];
  /** Order failed yang ternyata lunas di Midtrans. */
  dipulihkan: string[];
  dikirimUlang: string[];
}

export function buatHasilSapuan(): HasilSapuan {
  return { gagal: [], lunas: [], dibiarkan: [], dipulihkan: [], dikirimUlang: [] };
}

/**
 * Menjalankan kedua pekerjaan dan mengisi `hasil` sambil jalan.
 *
 * `hasil` diterima dari pemanggil, bukan cuma dikembalikan, supaya pembacaan
 * daftar yang gagal di tengah jalan (satu-satunya yang dilempar dari sini)
 * tetap meninggalkan catatan apa yang sudah sempat dikerjakan.
 */
export async function sapuPendingKedaluwarsa<O extends OrderSapuan>(
  now: Date,
  serverKey: string,
  deps: DepsSapuan<O>,
  hasil: HasilSapuan = buatHasilSapuan()
): Promise<HasilSapuan> {
  for (const order of await deps.ambilPendingKedaluwarsa(now)) {
    let status;
    try {
      status = await deps.tanyaStatus(order.orderId);
    } catch (err) {
      // Midtrans tidak terjangkau untuk order ini: tanya lagi jam berikutnya,
      // dan lanjutkan ke order berikutnya.
      deps.log(`Cron expire-pending: status ${order.orderId} tidak bisa ditanyakan:`, err);
      hasil.dibiarkan.push(order.orderId);
      continue;
    }

    const keputusan = putuskanRekonsiliasi({
      ...status,
      serverKey,
      orderId: order.orderId,
      expectedAmount: order.amount,
      lewatBatasTunggu: lewatBatasTungguPending(order, now),
    });

    // Per order, supaya satu tulisan yang gagal tidak menahan sisa antrean.
    try {
      if (keputusan === 'gagal') {
        if (await deps.tandaiGagal(order.orderId)) hasil.gagal.push(order.orderId);
      } else if (keputusan === 'lunas') {
        deps.log(
          `Cron expire-pending: order ${order.orderId} ternyata LUNAS di Midtrans tapi notifikasinya tidak pernah tercatat. Dilunasi dari sini.`
        );
        await deps.tandaiLunasLaluKirim(order);
        hasil.lunas.push(order.orderId);
      } else {
        hasil.dibiarkan.push(order.orderId);
      }
    } catch (err) {
      deps.log(`Cron expire-pending: gagal memproses ${order.orderId}:`, err);
      hasil.dibiarkan.push(order.orderId);
    }
  }

  await sapuGagalBaru(now, serverKey, deps, hasil);

  for (const order of await deps.ambilLunasTertunda(now)) {
    const pengiriman = await deps.susulPengiriman(order);
    if (pengiriman && (pengiriman.drive === 'terkirim' || pengiriman.email === 'terkirim')) {
      hasil.dikirimUlang.push(order.orderId);
    }
  }

  return hasil;
}

/**
 * Menanyakan ulang order `failed` yang masih baru, dan HANYA bertindak kalau
 * jawabannya lunas.
 *
 * Celah yang ditutup: kartu pertama ditolak (`deny`, order ditandai failed),
 * pembeli mencoba kartu lain di halaman Snap yang sama dan berhasil, lalu
 * notifikasi `settlement`-nya tidak pernah tercatat. Webhook sanggup memindahkan
 * failed ke paid, tapi hanya kalau notifikasinya sampai; sapuan pending di atas
 * tidak pernah melihat order ini karena statusnya bukan pending lagi. Uangnya
 * masuk, pembeli tidak dapat apa-apa, dan halaman pesanannya berkata "tidak ada
 * biaya yang tertagih".
 *
 * Asimetris dengan sengaja: `gagal` dan `biarkan` tidak mengubah apa pun,
 * karena order ini memang sudah gagal. Syarat `lunas` sama ketatnya dengan
 * rekonsiliasi pending (tanda tangan sah, order ini, nominal cocok).
 */
async function sapuGagalBaru<O extends OrderSapuan>(
  now: Date,
  serverKey: string,
  deps: DepsSapuan<O>,
  hasil: HasilSapuan
): Promise<void> {
  for (const order of await deps.ambilGagalBaru(now)) {
    try {
      const status = await deps.tanyaStatus(order.orderId);
      const keputusan = putuskanRekonsiliasi({
        ...status,
        serverKey,
        orderId: order.orderId,
        expectedAmount: order.amount,
        lewatBatasTunggu: false,
      });
      if (keputusan !== 'lunas') continue;

      deps.log(
        `Cron expire-pending: order ${order.orderId} berstatus failed tapi LUNAS di Midtrans. Dipulihkan dari sini.`
      );
      await deps.tandaiLunasLaluKirim(order);
      hasil.dipulihkan.push(order.orderId);
    } catch (err) {
      // Sama seperti rekonsiliasi pending: satu order yang bermasalah tidak
      // boleh menahan sisa antrean, dan jam berikutnya ditanyakan lagi.
      deps.log(`Cron expire-pending: gagal memeriksa ulang order failed ${order.orderId}:`, err);
    }
  }
}
