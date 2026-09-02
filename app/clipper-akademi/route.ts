import { NextResponse } from 'next/server';
import { linkAfiliasi } from '../lib/afiliasi';
import { catatKlikAfiliasi } from '../lib/afiliasiKlik';

/**
 * /clipper-akademi -> halaman penawaran Clipper Akademi, dengan kode afiliasi
 * SDBI menempel di query string.
 *
 * Sebuah route handler, bukan entri di `redirects()` next.config.ts, karena
 * yang dibeli di sini adalah angkanya: berapa orang benar-benar mengklik.
 * Dasbor program afiliasi hanya melaporkan versi mereka, dan tanpa hitungan
 * sendiri tidak ada dasar untuk membandingkan kalau laporan itu terasa sepi.
 * GTM tidak bisa menggantikannya: sebagian besar klik datang dari bio dan
 * blast WhatsApp, yang tidak pernah melewati halaman ber-GTM.
 */
export async function GET() {
  const link = linkAfiliasi('clipper-akademi');

  // Tanpa await: pencatatan tidak boleh menambah jeda pada tautan pemasaran.
  // Aman di sini karena app berjalan sebagai proses Node yang hidup terus di
  // Passenger, bukan fungsi serverless yang dibekukan begitu respons dikirim,
  // dan catatKlikAfiliasi menelan semua galatnya sendiri.
  void catatKlikAfiliasi(link.slug);

  return NextResponse.redirect(link.tujuan, {
    // 307, bukan 308. Kode kampanye dan domain checkout program afiliasi bisa
    // berganti, sedangkan pengalihan permanen diingat browser selamanya dan
    // tidak bisa ditarik lewat deploy berikutnya.
    status: 307,
    // Tujuannya boleh berubah kapan saja, jadi jangan ada perantara yang
    // menyimpan jawabannya.
    headers: { 'Cache-Control': 'no-store' },
  });
}
