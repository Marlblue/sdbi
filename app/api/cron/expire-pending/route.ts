import { NextRequest, NextResponse } from 'next/server';
import { markExpiredPendingOrdersFailed } from '../../../lib/orders';
import { isAuthorizedCronRequest } from '../../../lib/cronAuth';

export const dynamic = 'force-dynamic';

// Separate from /api/cron/revoke-expired on purpose, even though both sweep
// expired orders: this one only touches Postgres, so it can be scheduled hourly
// without calling the Drive API sixty times a day for nothing.
//
// Scheduled by a cPanel cron job that curls this route with
// `Authorization: Bearer $CRON_SECRET`, same as the revoke sweep.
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

  try {
    const expired = await markExpiredPendingOrdersFailed();
    if (expired.length > 0) {
      console.log(`Cron expire-pending: ${expired.length} order ditandai failed: ${expired.join(', ')}`);
    }
    return NextResponse.json({ expired: expired.length, orderIds: expired });
  } catch (err) {
    console.error('Cron expire-pending gagal:', err);
    return NextResponse.json({ error: 'Gagal menyapu order kedaluwarsa.' }, { status: 500 });
  }
}
