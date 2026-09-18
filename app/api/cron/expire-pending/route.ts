import { NextRequest, NextResponse } from 'next/server';
import {
  getExpiredPendingOrders,
  getPaidOrdersPendingDelivery,
  markPendingOrderFailed,
  type Order,
} from '../../../lib/orders';
import { isAuthorizedCronRequest } from '../../../lib/cronAuth';
import { ambilStatusTransaksi } from '../../../lib/midtransApi';
import { susulPengiriman, tandaiLunasLaluKirim } from '../../../lib/pesananLunas';
import { catatDetakCron } from '../../../lib/detakCronDb';
import { alertOps } from '../../../lib/opsAlert';
import { getClientIp, isRateLimited } from '../../../lib/rateLimit';
import { buatHasilSapuan, sapuPendingKedaluwarsa } from '../../../lib/sapuanPending';

export const dynamic = 'force-dynamic';

/**
 * Batas laju, dihitung sebelum CRON_SECRET diperiksa, mengikuti /api/diag/config.
 * Pemanggil sahnya satu cron per jam, jadi angka ini cuma menahan penebak.
 */
const RATE_LIMIT = 10;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;

// Separate from /api/cron/revoke-expired on purpose, even though both sweep
// expired orders: this one never calls the Drive API for revocation, so it can
// be scheduled hourly.
//
// Scheduled by a cPanel cron job that curls this route with
// `Authorization: Bearer $CRON_SECRET`, same as the revoke sweep. Isi
// sapuannya ada di sapuanPending.ts, dan dijaga test di sana.
export async function GET(request: NextRequest) {
  if (isRateLimited(`cron-expire-pending:${getClientIp(request)}`, RATE_LIMIT, RATE_LIMIT_WINDOW_MS)) {
    return NextResponse.json({ error: 'Terlalu banyak permintaan.' }, { status: 429 });
  }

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
    alertOps('cron-expire-pending', 'Cron expire-pending dilewati: MIDTRANS_SERVER_KEY kosong di panel env cPanel.');
    return NextResponse.json({ error: 'MIDTRANS_SERVER_KEY belum dikonfigurasi.' }, { status: 500 });
  }

  const hasil = buatHasilSapuan();
  try {
    await sapuPendingKedaluwarsa<Order>(
      new Date(),
      serverKey,
      {
        ambilPendingKedaluwarsa: (now) => getExpiredPendingOrders(now),
        tanyaStatus: (orderId) => ambilStatusTransaksi(orderId, serverKey),
        tandaiGagal: markPendingOrderFailed,
        tandaiLunasLaluKirim,
        ambilLunasTertunda: (now) => getPaidOrdersPendingDelivery(now),
        susulPengiriman,
        log: (pesan, err) => console.error(pesan, err ?? ''),
      },
      hasil
    );
  } catch (err) {
    console.error('Cron expire-pending gagal:', err);
    // Sapuan ini jaring terakhir untuk notifikasi lunas yang hilang. Kalau ia
    // ikut gagal, pembeli yang sudah membayar menunggu aksesnya tanpa ada yang tahu.
    alertOps(
      'cron-expire-pending',
      `Cron expire-pending GAGAL: ${err instanceof Error ? err.message : String(err)}. ` +
        'Order pending dan pengiriman susulan tertunda sampai sapuan berikutnya berhasil.'
    );
    return NextResponse.json({ error: 'Gagal menyapu order kedaluwarsa.', ...hasil }, { status: 500 });
  }

  // Sesudah sapuan selesai, bukan di awal: yang ingin dibuktikan adalah cron
  // yang jalan sampai tuntas, bukan cron yang sekadar dipanggil.
  await catatDetakCron('expire-pending');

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
