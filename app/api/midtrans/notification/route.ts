import { NextRequest, NextResponse } from 'next/server';
import { claimPendingNotification, getOrderById, updateOrderStatus } from '../../../lib/orders';
import { sendPendingPaymentEmail } from '../../../lib/email';
import { depsPengiriman, tandaiLunasLaluKirim } from '../../../lib/pesananLunas';
import { lengkapiPengiriman } from '../../../lib/pengirimanPesanan';
import {
  classifyTransaction,
  isExpectedAmount,
  isValidSignature,
  type MidtransNotification,
} from '../../../lib/midtransWebhook';

/**
 * Balasan untuk kegagalan yang bisa sembuh sendiri.
 *
 * Midtrans hanya mengulang notifikasi yang dibalas non-2xx. Versi sebelumnya
 * membalas 200 untuk semuanya, termasuk saat Supabase tidak terjawab (project
 * free-tier yang tertidur, atau kedipan jaringan), jadi notifikasi `settlement`
 * yang datang di saat itu hilang untuk selamanya: pembeli sudah membayar, tidak
 * menerima apa pun, lalu sapuan cron menandai ordernya gagal.
 *
 * Aturannya sekarang: non-2xx untuk semua kegagalan yang terjadi SEBELUM
 * keputusan tercatat di database, 200 sesudahnya.
 */
function cobaLagi(alasan: string, err?: unknown) {
  console.error(`Midtrans webhook: ${alasan}. Dibalas 503 supaya Midtrans mengulang.`, err ?? '');
  return NextResponse.json({ error: 'Sedang tidak bisa diproses, silakan ulangi.' }, { status: 503 });
}

const DITERIMA = () => NextResponse.json({ received: true }, { status: 200 });

/** Order yang lunas kurang dari ini masih dianggap sedang dikirim handler lain. */
const JEDA_SUSULAN_MS = 2 * 60 * 1000;

// Midtrans server-to-server webhook. No cookies/session involved: trust is
// established purely via the signature check below.
export async function POST(request: NextRequest) {
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) {
    // Env yang kosong adalah salah konfigurasi yang dibetulkan manusia, dan
    // notifikasi yang dibalas 503 sementara itu masih diulang Midtrans.
    return cobaLagi('MIDTRANS_SERVER_KEY belum dikonfigurasi');
  }

  let payload: MidtransNotification;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: 'Payload tidak valid.' }, { status: 400 });
  }

  if (!isValidSignature(payload, serverKey)) {
    console.warn('Midtrans webhook: signature tidak valid, notifikasi ditolak.', payload.order_id);
    return NextResponse.json({ error: 'Signature tidak valid.' }, { status: 401 });
  }

  const orderId = payload.order_id as string;
  const transactionStatus = typeof payload.transaction_status === 'string' ? payload.transaction_status : '';
  const fraudStatus = typeof payload.fraud_status === 'string' ? payload.fraud_status : '';

  let order;
  try {
    order = await getOrderById(orderId);
  } catch (err) {
    return cobaLagi(`gagal membaca order ${orderId}`, err);
  }
  if (!order) {
    // Permanen, bukan sementara: mengulangnya tidak akan membuat order muncul.
    console.error(`Midtrans webhook: order ${orderId} tidak ditemukan di storage.`);
    return DITERIMA();
  }

  // Midtrans may resend the same notification. Nothing is re-marked, but any
  // delivery step that never got recorded (the process died right after the
  // row went paid) is finished here instead of being lost.
  if (order.status === 'paid') {
    // Baru saja lunas berarti handler yang menandainya kemungkinan besar masih
    // mengirim; menyusulinya sekarang cuma menggandakan email akses.
    const umurLunasMs = order.paidAt ? Date.now() - new Date(order.paidAt).getTime() : Infinity;
    if (umurLunasMs > JEDA_SUSULAN_MS) {
      await lengkapiPengiriman(order, depsPengiriman);
    }
    return DITERIMA();
  }

  const outcome = classifyTransaction(transactionStatus, fraudStatus);

  if (outcome === 'paid') {
    // Last gate before the material leaves our hands: the notification has to
    // be for the amount this order actually charges. Deliberately left
    // 'pending' rather than 'failed': a mismatch is an anomaly for a human to
    // look at, not a buyer to be told their payment was cancelled.
    if (!isExpectedAmount(payload.gross_amount, order.amount)) {
      console.error(
        `Midtrans webhook: nominal tidak cocok untuk order ${orderId}. ` +
          `Notifikasi ${String(payload.gross_amount)}, seharusnya ${order.amount}. ` +
          `Akses TIDAK diberikan, order dibiarkan pending untuk diperiksa manual.`
      );
      return DITERIMA();
    }

    try {
      await tandaiLunasLaluKirim(order);
    } catch (err) {
      return cobaLagi(`gagal menandai order ${orderId} lunas`, err);
    }
    return DITERIMA();
  }

  if (outcome === 'failed') {
    try {
      await updateOrderStatus(orderId, 'failed');
    } catch (err) {
      return cobaLagi(`gagal menandai order ${orderId} gagal`, err);
    }
    return DITERIMA();
  }

  // Pending (or capture+challenge): status stays "pending". Midtrans sends
  // this once the buyer has picked a channel and the VA exists, which is the
  // first moment a resume link is worth anything, so mail it now, exactly
  // once. Tetap 200 walau gagal: yang hilang cuma pengingat, bukan uang, dan
  // mengulang seluruh notifikasi demi itu tidak sepadan.
  const shouldNotify = await claimPendingNotification(orderId).catch((err) => {
    console.error(`Gagal klaim notifikasi pending untuk order ${orderId}:`, err);
    return false;
  });
  if (shouldNotify) {
    await sendPendingPaymentEmail({
      to: order.customerEmail,
      courseTitle: order.courseTitle,
      orderId,
      amount: order.amount,
      expiresAt: order.paymentExpiresAt,
    }).catch((err) =>
      console.error(`Gagal mengirim email pembayaran tertunda untuk order ${orderId}:`, err)
    );
  }
  return DITERIMA();
}
