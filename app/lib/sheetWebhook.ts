/**
 * Pengiriman satu baris ke webhook Google Apps Script (chat lead & pendaftaran
 * bootcamp), plus pemeriksaan hasilnya.
 *
 * Kenapa ini tidak sesederhana `fetch(...)`: Apps Script membalas 200/302 walau
 * `doPost`-nya gagal di tengah jalan: sheet-nya hilang, izin dicabut, atau lock
 * timeout hanya muncul sebagai {"ok":false} di body. Versi sebelumnya cuma
 * memeriksa status HTTP dan menelan error jaringan diam-diam, jadi pendaftar
 * yang gagal ditulis tetap terlihat sukses: notifikasi WhatsApp berangkat,
 * barisnya tidak pernah ada, dan tidak ada satu pun tanda bahwa itu terjadi.
 */

// Ekstensi .ts ikut ditulis supaya berkas ini bisa dimuat oleh type stripping
// bawaan Node saat `pnpm test`, yang meresolusi impor relatif apa adanya.
import { sheetSafePayload } from './formInput.ts';

/**
 * Batas tunggu satu permintaan ke Apps Script.
 *
 * Tanpa batas, timeout bawaan undici (sekitar lima menit) yang berlaku, dan
 * selama itu pendaftar menatap tombol "Mengirim...". Dua puluh detik, bukan
 * sepuluh, karena doPost bootcamp menunggu LockService sampai 30 detik saat
 * dua kiriman tiba bersamaan, dan kiriman kedua biasanya selesai jauh sebelum
 * batas itu.
 */
export const SHEET_WEBHOOK_TIMEOUT_MS = 20 * 1000;

/** Host tempat Apps Script menyajikan hasil doPost yang sudah dijalankan. */
const HOST_HASIL = 'script.googleusercontent.com';

/** Host dari header `location`, atau null kalau nilainya bukan URL. */
function hostDari(location: string, dasar: string): string | null {
  try {
    return new URL(location, dasar).hostname;
  } catch {
    return null;
  }
}

function galatTimeout(err: unknown): boolean {
  return err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
}

/** null kalau barisnya tertulis, atau keterangan singkat kegagalannya. */
export async function postToSheetWebhook(
  webhookUrl: string,
  payload: Record<string, unknown>
): Promise<string | null> {
  let response: Response;
  try {
    response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Penetralan rumus dipasang di sini, bukan di masing-masing route: di
      // ujung sana `appendRow()` mengeksekusi sel yang diawali "=" apa adanya,
      // dan route berikutnya yang menulis ke sheet tidak boleh bisa lupa.
      body: JSON.stringify({ ...sheetSafePayload(payload), timestamp: new Date().toISOString() }),
      // Google Apps Script kadang rewel dengan redirect otomatis, set manual.
      redirect: 'manual',
      signal: AbortSignal.timeout(SHEET_WEBHOOK_TIMEOUT_MS),
    });
  } catch (err) {
    // Dibedakan dari gagal terhubung: doPost yang lambat bisa saja tetap
    // menulis barisnya setelah kita berhenti menunggu, jadi yang menyalin
    // manual perlu tahu untuk memeriksa sheet dulu supaya tidak dobel.
    if (galatTimeout(err)) {
      return `Apps Script tidak menjawab dalam ${SHEET_WEBHOOK_TIMEOUT_MS / 1000} detik (barisnya mungkin tetap tertulis, periksa sheet dulu)`;
    }
    return `server tidak bisa menghubungi Apps Script (${
      err instanceof Error ? err.message : String(err)
    })`;
  }

  // Sukses dibalas 302 ke script.googleusercontent.com: doPost sudah selesai
  // dijalankan sebelum redirect itu dibuat, hasilnya yang disajikan di sana.
  const isRedirect = response.status === 302 || response.status === 303;
  if (!response.ok && !isRedirect) {
    return `Apps Script membalas ${response.status} ${response.statusText}`;
  }

  const resultUrl = isRedirect ? response.headers.get('location') : null;

  // Hanya redirect ke HOST_HASIL yang membuktikan doPost sudah berjalan. Deployment
  // yang aksesnya tidak lagi "Anyone" juga membalas 302, tapi ke halaman login
  // Google, dan di sana tidak ada satu baris pun yang ditulis.
  if (resultUrl) {
    const host = hostDari(resultUrl, webhookUrl);
    if (host !== null && !host.endsWith(HOST_HASIL)) {
      return `Apps Script mengalihkan ke ${host}, bukan ke hasil doPost (akses deployment bukan "Anyone" lagi?)`;
    }
  }

  try {
    let body = '';
    if (isRedirect) {
      if (resultUrl) {
        body = await (
          await fetch(resultUrl, { signal: AbortSignal.timeout(SHEET_WEBHOOK_TIMEOUT_MS) })
        ).text();
      }
    } else {
      body = await response.text();
      // Tanpa redirect, balasan sukses doPost selalu JSON. Halaman HTML yang
      // dibalas langsung adalah halaman galat milik Google sendiri (otorisasi
      // skrip kedaluwarsa, deployment rusak), yang dibuat SEBELUM doPost
      // sempat jalan. Beda dengan HTML sesudah redirect di atas, yang tetap
      // dianggap tertulis.
      if (/^\s*</.test(body)) {
        return 'Apps Script membalas halaman HTML, bukan hasil doPost (periksa otorisasi dan akses deployment)';
      }
    }
    const parsed: unknown = body ? JSON.parse(body) : null;
    if (parsed && typeof parsed === 'object' && (parsed as { ok?: unknown }).ok === false) {
      const detail = (parsed as { error?: unknown }).error;
      return `Apps Script menolak (${typeof detail === 'string' ? detail : 'tanpa keterangan'})`;
    }
  } catch {
    // Balasan yang tidak terbaca bukan bukti gagal: doPost jalan sebelum
    // redirect, jadi barisnya kemungkinan besar sudah tertulis. Jangan bikin
    // alarm palsu di notifikasi admin.
  }

  return null;
}

/**
 * Peringatan yang ditempel di bawah notifikasi WhatsApp kalau sheet-nya gagal.
 * Pesan itu jadi satu-satunya salinan data yang tersisa, jadi harus kelihatan
 * jelas bahwa ada yang perlu disalin manual.
 */
export function sheetWarning(sheetError: string | null): string {
  if (!sheetError) return '';
  return `\n\n*BELUM MASUK SPREADSHEET*. Salin data di atas manual.\nPenyebab: ${sheetError}`;
}
