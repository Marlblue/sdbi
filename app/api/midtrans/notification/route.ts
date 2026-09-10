import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import {
  claimPendingNotification,
  getOrderById,
  updateOrderStatus,
  markOrderPaid,
  recordFailedGrant,
  SLUG_TIDAK_DIKENAL,
} from '../../../lib/orders';
import {
  sendCourseAccessEmail,
  sendDriveGrantFailureAlert,
  sendPendingPaymentEmail,
} from '../../../lib/email';
import { getCourseBySlug } from '../../../lib/courses';
import { grantDriveAccess } from '../../../lib/googleDrive';
import { sendFonnteMessage } from '../../../lib/fonnte';
import {
  classifyTransaction,
  isExpectedAmount,
  isValidSignature,
  type MidtransNotification,
} from '../../../lib/midtransWebhook';

// Midtrans server-to-server webhook. No cookies/session involved: trust is
// established purely via the signature check below.
export async function POST(request: NextRequest) {
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) {
    console.error('Midtrans webhook: MIDTRANS_SERVER_KEY belum dikonfigurasi.');
    return NextResponse.json({ received: true }, { status: 200 });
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

  try {
    const order = await getOrderById(orderId);
    if (!order) {
      console.error(`Midtrans webhook: order ${orderId} tidak ditemukan di storage.`);
      return NextResponse.json({ received: true }, { status: 200 });
    }

    // Midtrans may resend the same notification; don't re-mark paid / re-send email.
    if (order.status === 'paid') {
      return NextResponse.json({ received: true }, { status: 200 });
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
        return NextResponse.json({ received: true }, { status: 200 });
      }

      const accessToken = crypto.randomBytes(24).toString('hex');
      const didTransition = await markOrderPaid(orderId, accessToken);
      if (!didTransition) {
        // Another concurrent notification already flipped this order to paid
        // (Midtrans retries the same event), so side effects already ran once.
        return NextResponse.json({ received: true }, { status: 200 });
      }
      const course = getCourseBySlug(order.slug);
      await sendCourseAccessEmail({
        to: order.customerEmail,
        courseTitle: order.courseTitle,
        accessToken,
        isEbook: course?.isEbook,
      });

      sendFonnteMessage(
        `*Order E-Course Lunas*\n\n` +
          `Kelas: ${order.courseTitle}\n` +
          `Pembeli: ${order.customerName || '-'}\n` +
          `Email: ${order.customerEmail}\n` +
          `WhatsApp: ${order.customerPhone || '-'}\n` +
          `Order ID: ${orderId}\n` +
          `Nominal: Rp ${order.amount.toLocaleString('id-ID')}`
      ).catch((err) => console.error(`Gagal mengirim notifikasi Fonnte untuk order ${orderId}:`, err));

      // Drive access is best-effort here: a failure must not turn into a
      // non-200 response, or Midtrans will keep retrying this notification
      // (and the buyer already has status 'paid' + their access-link email).
      // Failures are logged, persisted to `failed_grants` for manual
      // follow-up, and best-effort alerted to the admin inbox.
      if (course) {
        try {
          await grantDriveAccess(course.driveFileId, order.customerEmail);
        } catch (grantErr) {
          const errorMessage = grantErr instanceof Error ? grantErr.message : String(grantErr);
          console.error(`Gagal memberi akses Drive untuk order ${orderId}:`, grantErr);
          await recordFailedGrant({
            orderId,
            customerEmail: order.customerEmail,
            driveFileId: course.driveFileId,
            action: 'grant',
            errorMessage,
          }).catch((logErr) => console.error('Gagal mencatat failed_grants:', logErr));
          await sendDriveGrantFailureAlert({
            orderId,
            customerEmail: order.customerEmail,
            courseTitle: order.courseTitle,
            action: 'grant',
            errorMessage,
          }).catch((alertErr) => console.error('Gagal mengirim alert admin:', alertErr));
        }
      } else {
        // Sama beratnya dengan grant yang gagal, dan sebelumnya cuma jadi satu
        // baris log: pembeli sudah berstatus 'paid' dan sudah memegang email
        // tautan aksesnya, tapi tidak ada satu pun baris yang bisa dipakai
        // menyusulinya. Slug bisa hilang dari katalog karena kelas ditarik atau
        // slug-nya diubah sementara order lama masih pending, dan itu justru
        // saat catatannya paling dibutuhkan.
        const errorMessage = `Slug "${order.slug}" tidak ada di katalog courses.ts, akses Drive tidak bisa diberikan.`;
        console.error(`Midtrans webhook: ${errorMessage} (order ${orderId})`);
        await recordFailedGrant({
          orderId,
          customerEmail: order.customerEmail,
          // Folder tujuannya memang tidak diketahui: itu inti masalahnya, dan
          // kolomnya not null, jadi yang ditulis adalah keterangannya.
          driveFileId: SLUG_TIDAK_DIKENAL,
          action: 'grant',
          errorMessage,
        }).catch((logErr) => console.error('Gagal mencatat failed_grants:', logErr));
        await sendDriveGrantFailureAlert({
          orderId,
          customerEmail: order.customerEmail,
          courseTitle: order.courseTitle,
          action: 'grant',
          errorMessage,
        }).catch((alertErr) => console.error('Gagal mengirim alert admin:', alertErr));
      }
    } else if (outcome === 'failed') {
      await updateOrderStatus(orderId, 'failed');
    } else {
      // Pending (or capture+challenge): status stays "pending". Midtrans sends
      // this once the buyer has picked a channel and the VA exists, which is the
      // first moment a resume link is worth anything, so mail it now, exactly
      // once, and never let a mail failure become a non-200 (that would just
      // make Midtrans retry the whole notification).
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
    }
  } catch (err) {
    console.error('Midtrans webhook processing error:', err);
  }

  // Always 200 on our own errors so Midtrans doesn't hammer retries; the
  // error above is logged for manual follow-up.
  return NextResponse.json({ received: true }, { status: 200 });
}
