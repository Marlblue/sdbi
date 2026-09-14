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
 * 2. Pengiriman tertunda: order lunas yang email aksesnya atau izin Drive-nya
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
  ambilLunasTertunda(now: Date): Promise<O[]>;
  /** null kalau pemanggil lain sedang memegang klaim pengirimannya. Tidak pernah melempar. */
  susulPengiriman(order: O): Promise<{ drive: string; email: string } | null>;
  log(pesan: string, err?: unknown): void;
}

export interface HasilSapuan {
  gagal: string[];
  lunas: string[];
  dibiarkan: string[];
  dikirimUlang: string[];
}

export function buatHasilSapuan(): HasilSapuan {
  return { gagal: [], lunas: [], dibiarkan: [], dikirimUlang: [] };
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

  for (const order of await deps.ambilLunasTertunda(now)) {
    const pengiriman = await deps.susulPengiriman(order);
    if (pengiriman && (pengiriman.drive === 'terkirim' || pengiriman.email === 'terkirim')) {
      hasil.dikirimUlang.push(order.orderId);
    }
  }

  return hasil;
}
