import { NextRequest, NextResponse } from 'next/server';
import { isAuthorizedCronRequest } from '../../../lib/cronAuth';
import { periksaDetak } from '../../../lib/detakCron';
import { bacaDetakCron } from '../../../lib/detakCronDb';
import { getClientIp, isRateLimited } from '../../../lib/rateLimit';

export const dynamic = 'force-dynamic';

/**
 * Apakah cron cPanel masih jalan. Dipanggil workflow .github/workflows/cek-cron.yml
 * dua kali sehari; workflow itulah yang mengabari grup tim, karena yang sedang
 * diperiksa bisa saja keadaan di mana app ini sendiri tidak sehat.
 *
 * Dikunci CRON_SECRET seperti /api/diag/config: jawabannya tidak rahasia, tapi
 * setiap panggilan membaca Supabase, dan endpoint yang terbuka mengundang siapa
 * pun menghabiskan kuota itu.
 */
export async function GET(request: NextRequest) {
  if (isRateLimited(`cron-kesehatan:${getClientIp(request)}`, 10, 60 * 1000)) {
    return NextResponse.json({ error: 'Terlalu banyak permintaan.' }, { status: 429 });
  }

  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || !isAuthorizedCronRequest(request, cronSecret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Selalu 200 kalau sampai di sini, dengan `ok` sebagai jawabannya. Kode
  // non-200 disisakan untuk "endpoint-nya sendiri bermasalah", supaya workflow
  // bisa membedakan cron yang diam dari app yang tidak bisa ditanya.
  try {
    const detak = await bacaDetakCron();
    const masalah = periksaDetak(detak, new Date());
    return NextResponse.json({ ok: masalah.length === 0, masalah, detak });
  } catch (err) {
    const pesan = err instanceof Error ? err.message : String(err);
    console.error('Pemeriksaan kesehatan cron gagal:', err);
    return NextResponse.json({
      ok: false,
      masalah: [
        `Catatan detak cron tidak terbaca: ${pesan}. ` +
          'Kalau tabel cron_detak belum ada, jalankan supabase/migrations/0011_detak_cron.sql.',
      ],
    });
  }
}
