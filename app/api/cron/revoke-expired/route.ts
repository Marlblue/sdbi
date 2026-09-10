import { NextRequest, NextResponse } from 'next/server';
import { getCourseBySlug } from '../../../lib/courses';
import {
  getExpiredPaidOrdersPendingRevoke,
  markDriveAccessRevoked,
  recordFailedGrant,
  SLUG_TIDAK_DIKENAL,
} from '../../../lib/orders';
import { revokeDriveAccess } from '../../../lib/googleDrive';
import { sendDriveGrantFailureAlert } from '../../../lib/email';
import { isAuthorizedCronRequest } from '../../../lib/cronAuth';

export const dynamic = 'force-dynamic';

// Scheduled daily by a cPanel cron job that curls this route with
// `Authorization: Bearer $CRON_SECRET`. The check below is what keeps the
// endpoint from being triggered by anyone who guesses the URL.
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  // Fail closed. On Vercel the secret was injected automatically, so treating a
  // missing one as "no auth configured" was safe. Self-hosted there is no such
  // guarantee: an unset variable would silently expose the endpoint.
  if (!cronSecret) {
    console.error('CRON_SECRET tidak di-set; permintaan cron ditolak.');
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isAuthorizedCronRequest(request, cronSecret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Dibungkus dengan alasan yang sama seperti sapuan expire-pending: tanpa ini
  // Supabase yang tidak terjawab keluar sebagai 500 tanpa satu baris log pun,
  // jadi pencabutan akses Drive tertunda diam-diam sampai ada yang memeriksa
  // sendiri kenapa cron hariannya merah.
  let orders;
  try {
    orders = await getExpiredPaidOrdersPendingRevoke();
  } catch (err) {
    console.error('Cron revoke: gagal membaca order kedaluwarsa:', err);
    return NextResponse.json({ error: 'Gagal membaca order kedaluwarsa.' }, { status: 500 });
  }

  let revoked = 0;
  let failed = 0;

  for (const order of orders) {
    const course = getCourseBySlug(order.slug);
    if (!course) {
      // Dihitung sebagai gagal dan dicatat, bukan dilewati diam-diam. Barisnya
      // tetap `drive_access_revoked = false`, jadi tiap hari ia muncul lagi di
      // sapuan ini dan tiap hari hilang lagi tanpa jejak: pembeli memegang
      // folder kelas selamanya dan tidak ada satu pun angka yang menunjukkannya.
      failed++;
      const errorMessage = `Slug "${order.slug}" tidak ada di katalog courses.ts, folder yang harus dicabut tidak diketahui.`;
      console.error(`Cron revoke: ${errorMessage} (order ${order.orderId})`);
      await recordFailedGrant({
        orderId: order.orderId,
        customerEmail: order.customerEmail,
        driveFileId: SLUG_TIDAK_DIKENAL,
        action: 'revoke',
        errorMessage,
      }).catch((logErr) => console.error('Gagal mencatat failed_grants:', logErr));
      await sendDriveGrantFailureAlert({
        orderId: order.orderId,
        customerEmail: order.customerEmail,
        courseTitle: order.courseTitle,
        action: 'revoke',
        errorMessage,
      }).catch((alertErr) => console.error('Gagal mengirim alert admin:', alertErr));
      continue;
    }

    try {
      await revokeDriveAccess(course.driveFileId, order.customerEmail);
      await markDriveAccessRevoked(order.orderId);
      revoked++;
    } catch (err) {
      failed++;
      const errorMessage = err instanceof Error ? err.message : String(err);
      console.error(`Cron revoke: gagal mencabut akses order ${order.orderId}:`, err);
      await recordFailedGrant({
        orderId: order.orderId,
        customerEmail: order.customerEmail,
        driveFileId: course.driveFileId,
        action: 'revoke',
        errorMessage,
      }).catch((logErr) => console.error('Gagal mencatat failed_grants:', logErr));
      await sendDriveGrantFailureAlert({
        orderId: order.orderId,
        customerEmail: order.customerEmail,
        courseTitle: order.courseTitle,
        action: 'revoke',
        errorMessage,
      }).catch((alertErr) => console.error('Gagal mengirim alert admin:', alertErr));
    }
  }

  return NextResponse.json({ processed: orders.length, revoked, failed });
}
