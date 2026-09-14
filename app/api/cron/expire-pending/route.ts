import { NextRequest, NextResponse } from 'next/server';
import {
  getExpiredPendingOrders,
  getPaidOrdersPendingDelivery,
  markPendingOrderFailed,
} from '../../../lib/orders';
import { isAuthorizedCronRequest } from '../../../lib/cronAuth';
import { ambilStatusTransaksi } from '../../../lib/midtransApi';
import { putuskanRekonsiliasi } from '../../../lib/midtransWebhook';
import { lewatBatasTungguPending } from '../../../lib/orderExpiry';
import { lengkapiPengiriman } from '../../../lib/pengirimanPesanan';
import { depsPengiriman, tandaiLunasLaluKirim } from '../../../lib/pesananLunas';

export const dynamic = 'force-dynamic';

// Separate from /api/cron/revoke-expired on purpose, even though both sweep
// expired orders: this one never calls the Drive API for revocation, so it can
// be scheduled hourly.
//
// Scheduled by a cPanel cron job that curls this route with
// `Authorization: Bearer $CRON_SECRET`, same as the revoke sweep.
//
// Dua pekerjaan, keduanya menutup hal yang tidak bisa ditutup webhook sendiri:
//
// 1. Rekonsiliasi. Order pending yang jendela bayarnya lewat DITANYAKAN dulu ke
//    Midtrans sebelum ditandai gagal. Dari database, order yang notifikasi
//    lunasnya hilang terlihat persis sama dengan order yang ditinggal pembeli.
// 2. Pengiriman tertunda. Order lunas yang email aksesnya atau izin Drive-nya
//    belum tercatat terkirim diulang di sini.
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  // Fail closed, for the same reason as the revoke sweep: an unset secret must
  // not read as "no auth configured" and leave the endpoint open.
  if (!cronSecret) {
    console.error('CRON_SECRET tidak di-set; permintaan cron ditolak.');
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isAuthorizedCronRequest(request, cronSecret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) {
    // Tanpa kunci, status tidak bisa ditanyakan, dan menandai gagal tanpa
    // bertanya adalah persis kesalahan yang ditutup sapuan ini.
    console.error('Cron expire-pending: MIDTRANS_SERVER_KEY belum dikonfigurasi, sapuan dilewati.');
    return NextResponse.json({ error: 'MIDTRANS_SERVER_KEY belum dikonfigurasi.' }, { status: 500 });
  }

  const now = new Date();
  const hasil = { gagal: [] as string[], lunas: [] as string[], dibiarkan: [] as string[], dikirimUlang: [] as string[] };

  try {
    const kandidat = await getExpiredPendingOrders(now);
    for (const order of kandidat) {
      let status;
      try {
        status = await ambilStatusTransaksi(order.orderId, serverKey);
      } catch (err) {
        // Midtrans tidak terjangkau: tanya lagi jam berikutnya.
        console.error(`Cron expire-pending: status ${order.orderId} tidak bisa ditanyakan:`, err);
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
          if (await markPendingOrderFailed(order.orderId)) hasil.gagal.push(order.orderId);
        } else if (keputusan === 'lunas') {
          console.error(
            `Cron expire-pending: order ${order.orderId} ternyata LUNAS di Midtrans tapi notifikasinya tidak pernah tercatat. Dilunasi dari sini.`
          );
          await tandaiLunasLaluKirim(order);
          hasil.lunas.push(order.orderId);
        } else {
          hasil.dibiarkan.push(order.orderId);
        }
      } catch (err) {
        console.error(`Cron expire-pending: gagal memproses ${order.orderId}:`, err);
        hasil.dibiarkan.push(order.orderId);
      }
    }

    for (const order of await getPaidOrdersPendingDelivery(now)) {
      const pengiriman = await lengkapiPengiriman(order, depsPengiriman);
      if (pengiriman.drive === 'terkirim' || pengiriman.email === 'terkirim') {
        hasil.dikirimUlang.push(order.orderId);
      }
    }
  } catch (err) {
    console.error('Cron expire-pending gagal:', err);
    return NextResponse.json({ error: 'Gagal menyapu order kedaluwarsa.', ...hasil }, { status: 500 });
  }

  if (hasil.gagal.length + hasil.lunas.length + hasil.dikirimUlang.length > 0) {
    console.log(
      `Cron expire-pending: gagal ${hasil.gagal.length}, lunas ${hasil.lunas.length}, ` +
        `dikirim ulang ${hasil.dikirimUlang.length}, dibiarkan ${hasil.dibiarkan.length}`
    );
  }
  return NextResponse.json({
    // `expired` dipertahankan untuk skrip cron yang sudah membaca angka ini.
    expired: hasil.gagal.length,
    orderIds: hasil.gagal,
    ...hasil,
  });
}
