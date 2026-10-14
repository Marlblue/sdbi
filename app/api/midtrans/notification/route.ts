import { NextRequest, NextResponse } from 'next/server';
import {
  akhiriAksesKarenaRefund,
  catatRefundSebagian,
  claimPendingNotification,
  getOrderById,
  updateOrderStatus,
  type Order,
} from '../../../lib/orders';
import { sendPendingPaymentEmail } from '../../../lib/email';
import { sendFonnteMessage } from '../../../lib/fonnte';
import { susulPengiriman, tandaiLunasLaluKirim } from '../../../lib/pesananLunas';
import { tanganiNotifikasi, type DepsNotifikasi } from '../../../lib/notifikasiMidtrans';
import type { MidtransNotification } from '../../../lib/midtransWebhook';
import { oneLine } from '../../../lib/formInput';
import { alertOps } from '../../../lib/opsAlert';

/**
 * Efek samping sungguhan untuk tanganiNotifikasi(). Seluruh urutan keputusan,
 * termasuk kapan dibalas 503 supaya Midtrans mengulang, ada di
 * notifikasiMidtrans.ts dan dijaga test di sana.
 */
const deps: DepsNotifikasi<Order> = {
  ambilOrder: getOrderById,
  tandaiLunasLaluKirim,
  tandaiGagal: (orderId) => updateOrderStatus(orderId, 'failed'),
  klaimNotifikasiPending: claimPendingNotification,
  kirimEmailPending: (order) =>
    sendPendingPaymentEmail({
      to: order.customerEmail,
      courseTitle: order.courseTitle,
      orderId: order.orderId,
      amount: order.amount,
      expiresAt: order.paymentExpiresAt,
    }),
  susulPengiriman: async (order) => {
    await susulPengiriman(order);
  },
  akhiriAksesKarenaRefund: (orderId) => akhiriAksesKarenaRefund(orderId),
  catatRefundSebagian: (orderId) => catatRefundSebagian(orderId),
  kabariAdmin: sendFonnteMessage,
  log: (pesan, err) => console.error(pesan, err ?? ''),
  sekarang: () => Date.now(),
};

// Midtrans server-to-server webhook. No cookies/session involved: trust is
// established purely via the signature check inside tanganiNotifikasi().
export async function POST(request: NextRequest) {
  let payload: MidtransNotification;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: 'Payload tidak valid.' }, { status: 400 });
  }

  const { status, alasan } = await tanganiNotifikasi(payload, process.env.MIDTRANS_SERVER_KEY, deps);

  if (alasan === 'nominal tidak cocok') {
    // Kunci per order: Midtrans bisa mengirim ulang notifikasi yang sama, dan cukup
    // satu kabar per order. WhatsApp admin dikirim dari tanganiNotifikasi().
    const orderId = oneLine(String(payload.order_id ?? '-'));
    alertOps(
      `midtrans-nominal:${orderId}`,
      `Nominal pembayaran TIDAK COCOK untuk order ${orderId} (dibayar ${oneLine(String(payload.gross_amount ?? '-'))}). ` +
        'Akses belum diberikan dan order dibiarkan pending. Cek di dashboard Midtrans lalu putuskan manual.'
    );
  }

  if (status === 200) return NextResponse.json({ received: true }, { status: 200 });
  if (status === 401) return NextResponse.json({ error: 'Signature tidak valid.' }, { status: 401 });
  // 401 sengaja tidak dikabarkan: siapa pun bisa mem-POST ke sini, jadi itu
  // kabar tentang orang iseng, bukan tentang sistem kita. 503 berarti Midtrans
  // akan mengulang, tapi hanya beberapa kali; kalau penyebabnya (Supabase mati,
  // env kosong) tidak dibereskan, pembayaran yang sah tidak pernah tercatat.
  alertOps(
    'midtrans-503',
    `Webhook Midtrans dibalas 503 (order ${oneLine(String(payload.order_id ?? '-'))}). ` +
      'Midtrans akan mengulang, tapi periksa Supabase dan env server. Cron expire-pending ikut menyapu sisanya.'
  );
  return NextResponse.json({ error: 'Sedang tidak bisa diproses, silakan ulangi.' }, { status: 503 });
}
