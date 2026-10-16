/**
 * Pengiriman satu baris ke webhook Google Apps Script, plus pemeriksaan hasilnya. Tidak cukup
 * `fetch(...)`: Apps Script membalas 200/302 walau doPost gagal (sheet hilang, izin dicabut,
 * lock timeout), dan kegagalannya cuma terlihat sebagai {"ok":false} di body.
 */

// Ekstensi .ts ditulis supaya bisa dimuat type stripping Node saat `pnpm test`.
import { sheetSafePayload } from './formInput.ts';

/**
 * Batas tunggu satu permintaan. Tanpa batas, pendaftar menatap "Mengirim..." sampai timeout
 * bawaan (~5 menit). 20 detik karena doPost bootcamp bisa menunggu LockService saat dua
 * kiriman tiba bersamaan.
 */
export const SHEET_WEBHOOK_TIMEOUT_MS = 20 * 1000;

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
      // Penetralan rumus di sini, bukan di tiap route, supaya route baru tidak bisa lupa.
      // Token ditempel SESUDAHNYA: token yang diawali "-" akan diberi kutip dan tidak lagi
      // cocok dengan SHARED_SECRET di Apps Script.
      body: JSON.stringify({
        ...sheetSafePayload(payload),
        timestamp: new Date().toISOString(),
        token: process.env.FORMS_SHARED_SECRET ?? '',
      }),
      // Google Apps Script kadang rewel dengan redirect otomatis, set manual.
      redirect: 'manual',
      signal: AbortSignal.timeout(SHEET_WEBHOOK_TIMEOUT_MS),
    });
  } catch (err) {
    // Dibedakan dari gagal terhubung: doPost yang lambat bisa tetap menulis barisnya, jadi yang
    // menyalin manual perlu memeriksa sheet dulu supaya tidak dobel.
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
    }
    const parsed: unknown = body ? JSON.parse(body) : null;
    if (parsed && typeof parsed === 'object' && (parsed as { ok?: unknown }).ok === false) {
      const detail = (parsed as { error?: unknown }).error;
      return `Apps Script menolak (${typeof detail === 'string' ? detail : 'tanpa keterangan'})`;
    }
  } catch {
    // Balasan tak terbaca bukan bukti gagal (doPost jalan sebelum redirect); jangan alarm palsu.
  }

  return null;
}

/** Peringatan di bawah notifikasi WhatsApp kalau sheet gagal: pesan itu satu-satunya salinan. */
export function sheetWarning(sheetError: string | null): string {
  if (!sheetError) return '';
  return `\n\n*BELUM MASUK SPREADSHEET*. Salin data di atas manual.\nPenyebab: ${sheetError}`;
}
