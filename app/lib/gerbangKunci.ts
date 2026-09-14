/**
 * Urutan gerbang kunci yang dipakai layar check-in dan kedua panel blast.
 *
 * README menyebut gerbang kunci panel sudah disatukan di bootcampPanel.ts,
 * tapi /api/bootcamp-checkin masih menulis ulang urutan yang sama sendiri:
 * env kosong, body tak terbaca, kunci salah, lalu `periksaKunci`. Divergensi di
 * urutan seperti ini sudah pernah terjadi sekali di repo ini (batas laju yang
 * cuma sampai ke satu layar), jadi urutannya dikumpulkan di sini dan
 * masing-masing route tinggal menerjemahkan hasilnya ke bentuk balasannya
 * sendiri, yang memang berbeda.
 *
 * Tanpa impor Next supaya bisa diuji langsung. Batas laju tetap milik route,
 * karena angkanya sengaja berbeda per layar.
 */

// Ekstensi .ts, alasan yang sama seperti di sheetWebhook.ts.
import { matchesSecret } from './secretCompare.ts';

export type HasilGerbang =
  | { jenis: 'env-kosong' }
  | { jenis: 'payload-tidak-valid' }
  | { jenis: 'kunci-salah' }
  /** Pemanggil cuma menanyakan kuncinya; jangan sentuh spreadsheet. */
  | { jenis: 'kunci-ok' }
  | { jenis: 'lanjut'; body: Record<string, unknown> };

export async function bukaGerbangKunci(
  request: { json(): Promise<unknown> },
  kunciSeharusnya: string | undefined
): Promise<HasilGerbang> {
  if (!kunciSeharusnya) return { jenis: 'env-kosong' };

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { jenis: 'payload-tidak-valid' };
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { jenis: 'payload-tidak-valid' };
  }
  const isi = body as Record<string, unknown>;

  if (!matchesSecret(typeof isi.kunci === 'string' ? isi.kunci : '', kunciSeharusnya)) {
    return { jenis: 'kunci-salah' };
  }
  if (isi.periksaKunci === true) return { jenis: 'kunci-ok' };
  return { jenis: 'lanjut', body: isi };
}
