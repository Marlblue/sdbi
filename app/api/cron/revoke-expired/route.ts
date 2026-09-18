import { NextRequest, NextResponse } from 'next/server';
import { getCourseBySlug } from '../../../lib/courses';
import { folderDriveKelas } from '../../../lib/courseDrive';
import {
  getActivePaidEmailsForSlug,
  getExpiredPaidOrdersPendingRevoke,
  markDriveAccessRevoked,
  SLUG_TIDAK_DIKENAL,
} from '../../../lib/orders';
import { revokeDriveAccess } from '../../../lib/googleDrive';
import { isAuthorizedCronRequest } from '../../../lib/cronAuth';
import { catatDetakCron } from '../../../lib/detakCronDb';
import { alertOps } from '../../../lib/opsAlert';
import { getClientIp, isRateLimited } from '../../../lib/rateLimit';
import { getRegistrants } from '../../../lib/bootcampSheet';
import { laporkanKegagalan } from '../../../lib/pengirimanPesanan';
import { depsPengiriman } from '../../../lib/pesananLunas';
import { penerimaHadiahDariSheet, putuskanPencabutan } from '../../../lib/pencabutanAkses';

export const dynamic = 'force-dynamic';

// Scheduled daily by a cPanel cron job that curls this route with
// `Authorization: Bearer $CRON_SECRET`. The check below is what keeps the
// endpoint from being triggered by anyone who guesses the URL.
export async function GET(request: NextRequest) {
  // Dihitung sebelum CRON_SECRET diperiksa, mengikuti /api/diag/config.
  // Pemanggil sahnya satu cron per hari, jadi angka ini cuma menahan penebak.
  if (isRateLimited(`cron-revoke-expired:${getClientIp(request)}`, 10, 60 * 1000)) {
    return NextResponse.json({ error: 'Terlalu banyak permintaan.' }, { status: 429 });
  }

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
    alertOps(
      'cron-revoke',
      `Cron revoke-expired GAGAL membaca order: ${err instanceof Error ? err.message : String(err)}. ` +
        'Akses Drive yang habis masa belum dicabut.'
    );
    return NextResponse.json({ error: 'Gagal membaca order kedaluwarsa.' }, { status: 500 });
  }

  let revoked = 0;
  let failed = 0;
  let masihDipakai = 0;
  let ditunda = 0;

  // Dibaca sekali per sapuan dan hanya kalau memang ada kelas hadiah yang perlu
  // diperiksa: sebagian besar hari tidak ada, dan kuota baca sheet itu dipakai
  // bersama check-in bootcamp. `undefined` = belum dibaca, `null` = gagal dibaca.
  let penerimaHadiah: Set<string> | null | undefined;
  const bacaPenerimaHadiah = async () => {
    if (penerimaHadiah !== undefined) return penerimaHadiah;
    try {
      penerimaHadiah = penerimaHadiahDariSheet(await getRegistrants());
    } catch (err) {
      console.error('Cron revoke: sheet bootcamp tidak terbaca, pencabutan kelas hadiah ditunda:', err);
      penerimaHadiah = null;
    }
    return penerimaHadiah;
  };
  const emailAktifPerSlug = new Map<string, Set<string>>();

  for (const order of orders) {
    const course = getCourseBySlug(order.slug);
    const folder = folderDriveKelas(order.slug);
    const laporan = {
      orderId: order.orderId,
      customerEmail: order.customerEmail,
      courseTitle: order.courseTitle,
      action: 'revoke' as const,
    };

    if (!course || !folder) {
      // Dihitung sebagai gagal dan dicatat, bukan dilewati diam-diam. Barisnya
      // tetap `drive_access_revoked = false`, jadi tiap hari ia muncul lagi di
      // sapuan ini: pembeli memegang folder kelas selamanya dan tidak ada satu
      // pun angka yang menunjukkannya.
      failed++;
      const errorMessage = `Slug "${order.slug}" tidak ada di katalog courses.ts atau courseDrive.ts, folder yang harus dicabut tidak diketahui.`;
      console.error(`Cron revoke: ${errorMessage} (order ${order.orderId})`);
      await laporkanKegagalan({ ...laporan, driveFileId: SLUG_TIDAK_DIKENAL, errorMessage }, depsPengiriman);
      continue;
    }

    try {
      let emailAktif = emailAktifPerSlug.get(order.slug);
      if (!emailAktif) {
        emailAktif = await getActivePaidEmailsForSlug(order.slug);
        emailAktifPerSlug.set(order.slug, emailAktif);
      }

      const keputusan = putuskanPencabutan({
        email: order.customerEmail,
        slug: order.slug,
        emailAktif,
        kelasHadiah: Boolean(course.bootcampGift),
        penerimaHadiah: course.bootcampGift ? await bacaPenerimaHadiah() : null,
      });

      if (keputusan === 'tunda') {
        ditunda++;
        continue;
      }
      if (keputusan === 'cabut') {
        await revokeDriveAccess(folder, order.customerEmail, order.drivePermissionId);
        revoked++;
      } else {
        // Izinnya juga milik hak lain yang masih berlaku. Order ini tetap
        // ditandai selesai: kapan izinnya lepas sekarang ditentukan hak yang
        // lain itu (order berikutnya kedaluwarsa sendiri; hadiah bootcamp tidak).
        masihDipakai++;
      }
      await markDriveAccessRevoked(order.orderId);
    } catch (err) {
      failed++;
      const errorMessage = err instanceof Error ? err.message : String(err);
      console.error(`Cron revoke: gagal mencabut akses order ${order.orderId}:`, err);
      await laporkanKegagalan({ ...laporan, driveFileId: folder, errorMessage }, depsPengiriman);
    }
  }

  // Dicatat walau ada order yang gagal dicabut: kegagalan per order sudah
  // dilaporkan laporkanKegagalan di atas. Detak ini cuma membuktikan sapuannya
  // sendiri masih jalan sampai tuntas.
  await catatDetakCron('revoke-expired');

  return NextResponse.json({ processed: orders.length, revoked, failed, masihDipakai, ditunda });
}
