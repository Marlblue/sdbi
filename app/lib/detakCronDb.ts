import { getSupabaseAdmin } from './supabase';
import { NAMA_CRON, type NamaCron } from './detakCron';

/**
 * Mencatat bahwa satu sapuan cron selesai jalan. Tidak pernah melempar:
 * catatan yang gagal ditulis tidak boleh mengubah hasil sapuan yang sudah
 * selesai. Kalau gagalnya terus-menerus, pemeriksaan kesehatan yang akan
 * mengabarkannya sebagai cron yang diam.
 */
export async function catatDetakCron(nama: NamaCron, now: Date = new Date()): Promise<void> {
  try {
    const { error } = await getSupabaseAdmin()
      .from('cron_detak')
      .upsert({ nama, terakhir: now.toISOString() }, { onConflict: 'nama' });
    if (error) console.error(`Gagal mencatat detak cron ${nama}: ${error.message}`);
  } catch (err) {
    console.error(`Gagal mencatat detak cron ${nama}:`, err);
  }
}

/** Kapan tiap cron terakhir tercatat jalan. Melempar kalau Supabase tidak terbaca. */
export async function bacaDetakCron(): Promise<Partial<Record<NamaCron, string>>> {
  const { data, error } = await getSupabaseAdmin().from('cron_detak').select('nama, terakhir');
  if (error) throw new Error(`Gagal membaca cron_detak: ${error.message}`);

  const hasil: Partial<Record<NamaCron, string>> = {};
  for (const baris of (data ?? []) as { nama: string; terakhir: string }[]) {
    const nama = NAMA_CRON.find((n) => n === baris.nama);
    if (nama) hasil[nama] = baris.terakhir;
  }
  return hasil;
}
