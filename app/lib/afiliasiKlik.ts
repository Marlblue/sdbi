import { getSupabaseAdmin } from './supabase';
import { tanggalWib } from './tanggal';

/**
 * Menambah pencacah klik harian sebuah tautan afiliasi.
 *
 * Sengaja tidak pernah melempar. Tautan ini harus tetap mengantar pengunjung ke
 * tujuannya walaupun Supabase mati atau env-nya belum diisi: kehilangan satu
 * angka statistik jauh lebih murah daripada kehilangan calon pembeli di layar
 * galat. Kegagalannya dicatat ke log server supaya tidak hilang tanpa jejak.
 */
export async function catatKlikAfiliasi(slug: string): Promise<void> {
  try {
    const { error } = await getSupabaseAdmin().rpc('catat_klik_afiliasi', {
      p_slug: slug,
      p_tanggal: tanggalWib(Date.now()),
    });
    if (error) {
      console.error(`[afiliasi] gagal mencatat klik ${slug}:`, error.message);
    }
  } catch (err) {
    console.error(`[afiliasi] gagal mencatat klik ${slug}:`, err);
  }
}
